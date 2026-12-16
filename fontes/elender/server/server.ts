/* --------------------------------------------------------------------------------------------
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License. See License.txt in the project root for license information.
 * ------------------------------------------------------------------------------------------ */
import {
  createConnection,
  CompletionItem,
  CompletionItemKind,
  CompletionParams,
  Diagnostic,
  DiagnosticSeverity,
  DocumentSymbol,
  DidChangeWorkspaceFoldersParams,
  InitializeResult,
  ImplementationParams,
  InitializeParams,
  Location,
  MarkupKind,
  ProposedFeatures,
  SemanticTokens,
  SemanticTokensBuilder,
  SymbolInformation,
  TextEdit,
  TextDocumentSyncKind,
  TextDocuments,
  WorkspaceEdit
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { readdir, readFile, stat } from 'node:fs/promises';
import {
  monitorEventLoopDelay,
  PerformanceObserver,
  performance
} from 'node:perf_hooks';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  ParsedDocument,
  ParsedReference,
  ParseOptions,
  ParsePerformanceMetrics,
  ParserSymbolCatalog,
  GlobalVariableSymbolTable,
  RoutineParameter,
  RoutineDeclaration,
  RoutineStatementResolutionState,
  RoutineStatementWorkItem,
  TypeSymbol,
  createWorkspaceRoutineCandidates,
  findTypeDeclarationBaseAtOffset,
  getRoutineStatementWorkItems,
  getParserRegionKey,
  invalidateParsedDocumentReferences,
  normalizeTypeName,
  parseTypeDeclarations,
  resolveRoutineStatementWorkItem
} from './typeParser';
import {
  DeclarationRegionNode,
  DeclarationDependencyGraph,
  getWorkspaceDuplicateDeclarations,
  DocumentAnalysisMetrics,
  getDocumentAnalysis,
  invalidateDocumentAnalysis,
  SyntaxNode,
  WorkspaceDuplicateDeclaration,
  WorkspaceDeclarationChange,
  WorkspaceAnalysisIndex
} from './analysisModel';
import { isCurrentDocumentSnapshot } from './documentDiagnostics';
import { buildDocumentSymbols } from './documentSymbols';
import { formatDocument } from './documentFormatter';

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);
const parsedDocuments = new Map<string, ReturnType<typeof parseTypeDeclarations>>();
const profileEnabled = process.env.POP_LSP_PROFILE === '1';
const incrementalDeclarationResolutionEnabled =
  process.env.POP_LSP_INCREMENTAL_DECLARATIONS === '1';
const verifyIncrementalDeclarationResolution =
  incrementalDeclarationResolutionEnabled &&
  process.env.POP_LSP_VERIFY_INCREMENTAL_DECLARATIONS === '1';
const configuredSlowProfileThreshold = Number(
  process.env.POP_LSP_PROFILE_SLOW_MS
);
const slowProfileThresholdMs = Number.isFinite(configuredSlowProfileThreshold) &&
  configuredSlowProfileThreshold > 0
  ? configuredSlowProfileThreshold
  : 5000;
const eventLoopDelay = profileEnabled
  ? monitorEventLoopDelay({ resolution: 20 })
  : undefined;
let nextProfileRequestId = 0;
let pendingProfileRequests = 0;
type SemanticPriority =
  | 'request'
  | 'cursor'
  | 'nearby'
  | 'visible'
  | 'idle';
type SemanticResolutionStatus =
  | 'pending'
  | 'queued'
  | 'processing'
  | 'resolved'
  | 'invalid';

interface LazySemanticStatement {
  uri: string;
  sourceAnalysis: SourceAnalysisCacheEntry;
  routineState: LazySemanticRoutine;
  workItem: RoutineStatementWorkItem;
  index: number;
  status: SemanticResolutionStatus;
  priority: SemanticPriority;
  diagnostics: ParsedDocument['diagnostics'];
  stateAfter?: RoutineStatementResolutionState;
  promise?: Promise<void>;
  resolve?: () => void;
  reject?: (error: unknown) => void;
}

interface LazySemanticRoutine {
  declaration: RoutineDeclaration;
  statements: LazySemanticStatement[];
  state: RoutineStatementResolutionState;
}

interface LazyDocumentSemantics {
  source: string;
  version: number;
  revision: number;
  catalogKey: string;
  routines: LazySemanticRoutine[];
  routineCandidates?: RoutineDeclaration[];
  createRoutineCandidates: () => RoutineDeclaration[];
  globalVariables: ParsedDocument['globalVariables'];
  globalVariableSymbols: GlobalVariableSymbolTable;
  unresolvedStatements: number;
}

interface SourceAnalysisCacheEntry {
  source: string;
  version: number;
  revision: number;
  baseParsed?: ParsedDocument;
  parsed?: ParsedDocument;
  catalogKey?: string;
  semantics?: LazyDocumentSemantics;
  previousSemantics?: LazyDocumentSemantics;
}
interface QueuedSemanticStatement {
  statement: LazySemanticStatement;
  priority: number;
  sequence: number;
}
interface SemanticViewportParams {
  uri: string;
  version: number;
  position: { line: number; character: number };
  visibleRanges: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  }[];
}
const semanticPriorityValue: Record<SemanticPriority, number> = {
  request: 0,
  cursor: 1,
  nearby: 2,
  visible: 3,
  idle: 4
};
const semanticIncompleteDiagnosticMessage =
  'A análise semântica deste documento está incompleta; alguns diagnósticos podem ainda não estar disponíveis.';
const semanticQueue: QueuedSemanticStatement[] = [];
let semanticQueueSequence = 0;
let semanticQueueRunning = false;
let semanticQueueDirty = false;
let semanticIdleTimer: ReturnType<typeof setTimeout> | undefined;
const semanticIdleDirectories = new Set<string>();
const sourceAnalysisCache = new Map<string, SourceAnalysisCacheEntry>();
let workspaceDuplicateDeclarationsByUri = new Map<
  string,
  WorkspaceDuplicateDeclaration[]
>();
let nextSourceRevision = 0;
let workspaceDocumentIndex: Map<
  string,
  { document: TextDocument; parsed: ParsedDocument }
> | undefined;
let previousWorkspaceDocumentIndex: Map<
  string,
  { document: TextDocument; parsed: ParsedDocument }
> | undefined;
const workspaceDocumentSources = new WeakMap<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>,
  Map<string, string>
>();
let workspaceRefreshPromise: Promise<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>
> | undefined;
let workspaceRevision = 0;
let startupWorkspaceFolders: readonly { uri: string }[] = [];
let workspaceDirectorySnapshots = new Map<string, {
  modificationTime: number;
  changeTime: number;
}>();
const documentSymbolsCache = new WeakMap<ParsedDocument, DocumentSymbol[]>();
const semanticTokensCache = new WeakMap<ParsedDocument, SemanticTokens>();
const semanticTokenTypes = [
  'popTypeArticle',
  'popTypeDeclarationName',
  'popSimpleTypeOperator',
  'popTypeTerminator'
] as const;
const semanticTokenTypeIndex = new Map(
  semanticTokenTypes.map((type, index) => [type, index])
);
const workspaceAnalysisIndexes = new WeakMap<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>,
  WorkspaceAnalysisIndex
>();
const workspaceDeclarationDependencyGraphs = new WeakMap<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>,
  DeclarationDependencyGraph
>();
const workspaceCompletionItems = new WeakMap<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>,
  Map<string, CompletionItem[]>
>();
let documentSymbolsUpdatePromise: Promise<void> | undefined;
let documentSymbolsUpdatePending = false;
let workspaceInvalidationPending = false;
let documentChangeUpdateTimer: ReturnType<typeof setTimeout> | undefined;
const utf8EncodingPromptsSent = new Set<string>();
const windows1252EncodedFiles = new Set<string>();


// início
import * as inspector from 'node:inspector';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as juntar } from 'node:path';

const cpuProfileEnabled = process.env.POP_LSP_CPU_PROFILE === '1';

let cpuProfilerSession: inspector.Session | undefined;
let cpuProfilerStarted = false;
let cpuProfilerStopPromise: Promise<void> | undefined;

function postInspector<T>(
  session: inspector.Session,
  method: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    session.post(method, (error, parameters) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(parameters as T);
    });
  });
}

async function startCpuProfiler(): Promise<void> {
  if (!cpuProfileEnabled) {
    return;
  }

  const session = new inspector.Session();

  try {
    session.connect();

    await postInspector(session, 'Profiler.enable');
    await postInspector(session, 'Profiler.start');

    cpuProfilerSession = session;
    cpuProfilerStarted = true;

    console.log(
      '[POP-LSP CPU PROF] Captura iniciada.'
    );
  } catch (error) {
    session.disconnect();

    console.error(
      `[POP-LSP CPU PROF] Falha ao iniciar: ${String(error)}`
    );
  }
}

async function stopCpuProfiler(): Promise<void> {
  if (cpuProfilerStopPromise) {
    return cpuProfilerStopPromise;
  }

  if (!cpuProfilerSession || !cpuProfilerStarted) {
    return;
  }

  cpuProfilerStopPromise = (async () => {
    const session = cpuProfilerSession!;

    cpuProfilerStarted = false;

    try {
      const result = await postInspector<{
        profile: object;
      }>(session, 'Profiler.stop');

      const filename = juntar(
        tmpdir(),
        `pop-lsp-${process.pid}-${Date.now()}.cpuprofile`
      );

      writeFileSync(
        filename,
        JSON.stringify(result.profile)
      );

      console.log(
        `[POP-LSP CPU PROF] Perfil salvo: ${filename}`
      );
    } catch (error) {
      console.error(
        `[POP-LSP CPU PROF] Falha ao salvar: ${String(error)}`
      );
    } finally {
      session.disconnect();
      cpuProfilerSession = undefined;
    }
  })();

  return cpuProfilerStopPromise;
}


if (cpuProfileEnabled) {
/*
console.error('[POP-LSP startup]', JSON.stringify({
  execPath: process.execPath,
  execArgv: process.execArgv,
  electronRunAsNode: process.env.ELECTRON_RUN_AS_NODE,
  cpuProfSupported: process.allowedNodeEnvironmentFlags.has('--cpu-prof'),
  argv: process.argv,
  versions: process.versions
}, null, 2));*/

process.on('beforeExit', (code) => {
  console.error('[POP-LSP CPU PROF] beforeExit:', code);
});

process.on('exit', (code) => {
  console.error('[POP-LSP CPU PROF] exit:', code);
});

process.on('uncaughtExceptionMonitor', (error, origin) => {
  console.error('[POP-LSP CPU PROF] uncaughtException:', origin, error);
});

// fim
}


function documentAnalysisProfiler(
  requestId: number,
  requestDocumentUri: string,
  documentUri = requestDocumentUri
): ((metrics: DocumentAnalysisMetrics) => void) | undefined {
  if (!profileEnabled) {
    return undefined;
  }
  return metrics => logProfile({
    event: 'document-analysis-index',
    requestId,
    requestDocumentUri,
    documentUri,
    ...metrics
  });
}

function findDocumentReference(
  parsed: ParsedDocument,
  offset: number,
  requestId: number,
  documentUri: string,
  sourceLength?: number,
  kind?: ParsedReference['kind']
) {
  return getDocumentAnalysis(
    parsed,
    sourceLength,
    documentAnalysisProfiler(requestId, documentUri)
  ).findReferenceAt(offset, kind);
}

function getWorkspaceAnalysisIndex(
  workspaceDocuments: Map<
    string,
    { document: TextDocument; parsed: ParsedDocument }
  >,
  requestId = 0,
  requestDocumentUri = ''
): WorkspaceAnalysisIndex {
  const cachedIndex = workspaceAnalysisIndexes.get(workspaceDocuments);
  if (cachedIndex) {
    logProfile({
      event: 'workspace-reference-index',
      requestId,
      requestDocumentUri,
      durationMs: 0,
      documents: cachedIndex.documentCount,
      references: cachedIndex.referenceCount,
      dependencyEdges: cachedIndex.dependencyCount,
      cacheHit: true
    });
    return cachedIndex;
  }
  const startedAt = profileEnabled ? performance.now() : 0;
  const index = new WorkspaceAnalysisIndex(
    [...workspaceDocuments.values()].map(({ document, parsed }) => ({
      uri: document.uri,
      directory: dirname(fileURLToPath(document.uri)),
      parsed
    }))
  );
  workspaceAnalysisIndexes.set(workspaceDocuments, index);
  logProfile({
    event: 'workspace-reference-index',
    requestId,
    requestDocumentUri,
    durationMs: profileEnabled ? performance.now() - startedAt : 0,
    documents: index.documentCount,
    references: index.referenceCount,
    dependencyEdges: index.dependencyCount,
    cacheHit: false
  });
  return index;
}

function getWorkspaceDeclarationDependencyGraph(
  workspaceDocuments: Map<
    string,
    { document: TextDocument; parsed: ParsedDocument }
  >
): DeclarationDependencyGraph {
  const cachedGraph = workspaceDeclarationDependencyGraphs.get(
    workspaceDocuments
  );
  if (cachedGraph) {
    logProfile({
      event: 'declaration-region-graph',
      durationMs: 0,
      regions: cachedGraph.nodes.length,
      dependencyEdges: cachedGraph.edges.length,
      unresolvedReferences: cachedGraph.unresolvedReferenceCount,
      cacheHit: true
    });
    return cachedGraph;
  }
  const startedAt = profileEnabled ? performance.now() : 0;
  const graph = new DeclarationDependencyGraph(
    [...workspaceDocuments.values()].map(({ document, parsed }) => ({
      uri: document.uri,
      directory: dirname(fileURLToPath(document.uri)),
      parsed
    }))
  );
  workspaceDeclarationDependencyGraphs.set(workspaceDocuments, graph);
  logProfile({
    event: 'declaration-region-graph',
    durationMs: profileEnabled ? performance.now() - startedAt : 0,
    regions: graph.nodes.length,
    dependencyEdges: graph.edges.length,
    unresolvedReferences: graph.unresolvedReferenceCount,
    cacheHit: false
  });
  return graph;
}

interface DeclarationSurfaceEntry {
  change: WorkspaceDeclarationChange;
  fingerprints: string[];
}

function normalizeDeclarationText(
  source: string,
  range: { start: number; end: number },
  commentRanges: readonly { start: number; end: number }[]
): string {
  const comments = commentRanges.filter(comment =>
    comment.start < range.end && comment.end > range.start
  );
  let normalized = '';
  let inString = false;
  let pendingWhitespace = false;
  let commentIndex = 0;
  for (let offset = range.start; offset < range.end; offset++) {
    while (
      commentIndex < comments.length &&
      comments[commentIndex].end <= offset
    ) {
      commentIndex++;
    }
    const comment = comments[commentIndex];
    if (comment && offset >= comment.start && offset < comment.end) {
      pendingWhitespace = true;
      continue;
    }
    const character = source[offset];
    if (inString) {
      normalized += character;
      if (character === '"' && source[offset + 1] === '"') {
        normalized += source[++offset];
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }
    if (character === '"') {
      if (pendingWhitespace && normalized.length > 0) {
        normalized += ' ';
      }
      pendingWhitespace = false;
      normalized += character;
      inString = true;
    } else if (/\s/u.test(character)) {
      pendingWhitespace = true;
    } else {
      if (pendingWhitespace && normalized.length > 0) {
        normalized += ' ';
      }
      pendingWhitespace = false;
      normalized += character;
    }
  }
  return normalized.trim();
}

function getDeclarationSurface(
  parsed: ParsedDocument | undefined,
  source: string
): Map<string, DeclarationSurfaceEntry> {
  const declarations = new Map<string, DeclarationSurfaceEntry>();
  if (!parsed) {
    return declarations;
  }
  const add = (
    kind: WorkspaceDeclarationChange['kind'],
    name: string | undefined,
    range: { start: number; end: number },
    semanticShape: unknown,
    container?: string
  ): void => {
    if (!name) {
      return;
    }
    const change = {
      kind,
      normalizedName: normalizeTypeName(name),
      normalizedContainer: container
        ? normalizeTypeName(container)
        : undefined
    };
    const key = JSON.stringify(change);
    const entry = declarations.get(key) ?? { change, fingerprints: [] };
    entry.fingerprints.push(JSON.stringify([
      normalizeDeclarationText(source, range, parsed.commentRanges ?? []),
      semanticShape
    ]));
    declarations.set(key, entry);
  };
  const addFields = (
    fields: NonNullable<ParsedDocument['declarations'][number]['fields']>,
    container: string | undefined
  ): void => {
    for (const field of fields) {
      const fieldType = field.kind === 'named'
        ? field.type.normalizedName
        : field.elementType.normalizedName;
      add(
        'field',
        field.name?.normalizedName,
        field.range,
        [field.kind, fieldType],
        container
      );
    }
  };

  for (const declaration of parsed.declarations) {
    add(
      'type',
      declaration.name.normalizedName,
      declaration.range,
      [
        declaration.baseType.normalizedName,
        declaration.pointedType?.normalizedName,
        declaration.scalarFactor
      ]
    );
    addFields(declaration.fields ?? [], declaration.name.normalizedName);
  }
  for (const declaration of parsed.globalVariables) {
    add(
      'variable',
      declaration.name.normalizedName,
      declaration.range,
      [
        declaration.type?.normalizedName,
        declaration.inferredTypeName,
        declaration.initializer?.kind,
        declaration.initializer?.text
      ]
    );
    addFields(
      declaration.fields ?? [],
      declaration.type?.normalizedName ?? declaration.inferredTypeName
    );
  }
  for (const routine of parsed.routines) {
    const commonShape = [
      routine.qualifier,
      routine.annotation,
      routine.isBooleanFunction,
      routine.isCompatible,
      routine.returnParameter
        ? [
          routine.returnParameter.name.normalizedName,
          routine.returnParameter.type.normalizedName
        ]
        : undefined,
      routine.computedField
        ? [
          routine.computedField.name.normalizedName,
          routine.computedField.structureType.normalizedName,
          routine.computedField.valueType?.normalizedName
        ]
        : undefined
    ];
    const parameterShape = (parameters: RoutineParameter[]) =>
      parameters.map(parameter => [
        parameter.name.normalizedName,
        parameter.type.normalizedName
      ]);
    add(
      'routine',
      routine.name.normalizedName,
      routine.range,
      [commonShape, parameterShape(routine.parameters)]
    );
    for (const [index, alias] of routine.alternateNames.entries()) {
      add(
        'routine',
        alias.normalizedName,
        alias.range,
        [
          alias.qualifier,
          commonShape,
          parameterShape(routine.alternateParameters[index] ?? [])
        ]
      );
    }
    if (routine.computedField) {
      add(
        'field',
        routine.computedField.name.normalizedName,
        routine.computedField.name.range,
        [
          routine.computedField.structureType.normalizedName,
          routine.computedField.valueType?.normalizedName
        ],
        routine.computedField.structureType.normalizedName
      );
    }
  }
  for (const entry of declarations.values()) {
    entry.fingerprints.sort();
  }
  return declarations;
}

function getSelectiveContextReuseUris(
  directory: string,
  current: {
    uri: string;
    document: TextDocument;
    source: string;
    analysis: SourceAnalysisCacheEntry;
    parsed: ParsedDocument;
  }[],
  previous: Map<string, {
    document: TextDocument;
    parsed: ParsedDocument;
  }> | undefined,
  previousSources: Map<string, string> | undefined,
  requestId: number,
  requestDocumentUri: string
): Set<string> | undefined {
  const selectionStartedAt = profileEnabled ? performance.now() : 0;
  const logSelection = (
    metrics: Record<string, number | string | boolean>
  ): void => {
    logProfile({
      event: 'workspace-context-dependency-analysis',
      requestId,
      requestDocumentUri,
      directory,
      durationMs: profileEnabled
        ? performance.now() - selectionStartedAt
        : 0,
      ...metrics
    });
  };
  if (!previous) {
    logSelection({
      dependencyAnalysisComplete: false,
      reason: 'no-previous-snapshot',
      currentDocuments: current.length
    });
    return undefined;
  }
  if (!previousSources) {
    logSelection({
      dependencyAnalysisComplete: false,
      reason: 'previous-source-snapshot-unavailable',
      currentDocuments: current.length
    });
    return undefined;
  }
  const oldEntries = new Map(
    [...previous].filter(([uri]) =>
      dirname(fileURLToPath(uri)) === directory
    )
  );
  const currentByUri = new Map(current.map(entry => [entry.uri, entry]));
  const changedUris = new Set<string>();
  const allUris = new Set([...oldEntries.keys(), ...currentByUri.keys()]);
  for (const uri of allUris) {
    const oldEntry = oldEntries.get(uri);
    const currentEntry = currentByUri.get(uri);
    if (
      oldEntry &&
      currentEntry &&
      previousSources.get(uri) === currentEntry.source
    ) {
      continue;
    }
    changedUris.add(uri);
  }
  if (changedUris.size === 0) {
    logSelection({
      dependencyAnalysisComplete: false,
      reason: 'no-source-changes',
      previousDocuments: oldEntries.size,
      currentDocuments: current.length
    });
    return new Set();
  }

  const declarationChangesByKey = new Map<
    string,
    WorkspaceDeclarationChange
  >();
  for (const uri of changedUris) {
    const oldEntry = oldEntries.get(uri);
    const currentEntry = currentByUri.get(uri);
    const previousSurface = getDeclarationSurface(
      oldEntry?.parsed,
      previousSources.get(uri) ?? ''
    );
    const currentSurface = getDeclarationSurface(
      currentEntry?.parsed,
      currentEntry?.source ?? ''
    );
    const declarationKeys = new Set([
      ...previousSurface.keys(),
      ...currentSurface.keys()
    ]);
    for (const key of declarationKeys) {
      const previousDeclaration = previousSurface.get(key);
      const currentDeclaration = currentSurface.get(key);
      if (
        previousDeclaration &&
        currentDeclaration &&
        JSON.stringify(previousDeclaration.fingerprints) ===
        JSON.stringify(currentDeclaration.fingerprints)
      ) {
        continue;
      }
      if (previousDeclaration) {
        declarationChangesByKey.set(key, previousDeclaration.change);
      }
      if (currentDeclaration) {
        declarationChangesByKey.set(key, currentDeclaration.change);
      }
    }
  }
  const declarationChanges = [...declarationChangesByKey.values()];
  const previousIndex = getWorkspaceAnalysisIndex(previous);
  const regionGraph = getWorkspaceDeclarationDependencyGraph(previous);
  const affected = new Set<string>();
  const regionAffected = new Set<string>();
  const changedRegionIds = declarationChanges.length > 0
    ? [...changedUris].flatMap(uri =>
      regionGraph.getRegions(uri).map(region => region.id)
    )
    : [];
  const affectedRegionIds = regionGraph.getAffectedRegionsForDeclarationChanges(
    directory,
    declarationChanges,
    changedRegionIds
  );
  for (const region of regionGraph.nodes) {
    if (affectedRegionIds.has(region.id)) {
      regionAffected.add(region.uri);
    }
  }
  for (const uri of changedUris) {
    if (currentByUri.has(uri)) {
      regionAffected.add(uri);
    }
  }
  for (const uri of changedUris) {
    if (declarationChanges.length === 0) {
      affected.add(uri);
      continue;
    }
    for (const affectedUri of
      previousIndex.getAffectedDocumentsForDeclarationChanges(
        uri,
        directory,
        declarationChanges
      )) {
      affected.add(affectedUri);
    }
  }
  const missingRegionCoverage = [...affected].filter(uri =>
    currentByUri.has(uri) && !regionAffected.has(uri)
  );
  if (missingRegionCoverage.length > 0) {
    logSelection({
      dependencyAnalysisComplete: false,
      reason: 'region-graph-missed-document-dependency',
      previousDocuments: oldEntries.size,
      currentDocuments: current.length,
      changedDocuments: changedUris.size,
      declarationChanges: declarationChanges.length,
      affectedDocuments: affected.size,
      affectedRegions: affectedRegionIds.size,
      regionAffectedDocuments: regionAffected.size,
      missingRegionCoverage: missingRegionCoverage.length
    });
    return undefined;
  }
  for (const uri of regionAffected) {
    affected.add(uri);
  }
  const reusableUris = new Set(
    current
      .filter(entry =>
        !affected.has(entry.uri) &&
        entry.analysis.parsed !== undefined
      )
      .map(entry => entry.uri)
  );
  logSelection({
    dependencyAnalysisComplete: true,
    reason: 'dependency-closure',
    previousDocuments: oldEntries.size,
    currentDocuments: current.length,
    changedDocuments: changedUris.size,
    declarationChanges: declarationChanges.length,
    affectedDocuments: affected.size,
    affectedRegions: affectedRegionIds.size,
    regionAffectedDocuments: regionAffected.size,
    candidateUnaffectedDocuments: reusableUris.size
  });
  return reusableUris;
}

function getReusableSemanticRegionSnapshots(
  directory: string,
  current: {
    uri: string;
    source: string;
    parsed: ParsedDocument;
  }[],
  previous: Map<string, {
    document: TextDocument;
    parsed: ParsedDocument;
  }> | undefined,
  previousSources: Map<string, string> | undefined
): Map<string, {
  source: string;
  parsed: ParsedDocument;
  regionKeys: ReadonlySet<string>;
}> {
  const snapshots = new Map<string, {
    source: string;
    parsed: ParsedDocument;
    regionKeys: ReadonlySet<string>;
  }>();
  if (!previous || !previousSources) {
    return snapshots;
  }
  const oldEntries = new Map(
    [...previous].filter(([uri]) =>
      dirname(fileURLToPath(uri)) === directory
    )
  );
  const currentByUri = new Map(current.map(entry => [entry.uri, entry]));
  if (
    oldEntries.size !== currentByUri.size ||
    [...oldEntries.keys()].some(uri => !currentByUri.has(uri))
  ) {
    return snapshots;
  }

  const changesByKey = new Map<string, WorkspaceDeclarationChange>();
  const changedUris = new Set<string>();
  for (const [uri, entry] of currentByUri) {
    const previousEntry = oldEntries.get(uri);
    const previousSource = previousSources.get(uri);
    if (!previousEntry || previousSource === undefined) {
      return new Map();
    }
    if (previousSource !== entry.source) {
      changedUris.add(uri);
    }
    const previousSurface = getDeclarationSurface(
      previousEntry.parsed,
      previousSource
    );
    const currentSurface = getDeclarationSurface(entry.parsed, entry.source);
    const keys = new Set([...previousSurface.keys(), ...currentSurface.keys()]);
    for (const key of keys) {
      const oldDeclaration = previousSurface.get(key);
      const newDeclaration = currentSurface.get(key);
      if (
        oldDeclaration &&
        newDeclaration &&
        JSON.stringify(oldDeclaration.fingerprints) ===
        JSON.stringify(newDeclaration.fingerprints)
      ) {
        continue;
      }
      if (oldDeclaration) {
        changesByKey.set(key, oldDeclaration.change);
      }
      if (newDeclaration) {
        changesByKey.set(key, newDeclaration.change);
      }
    }
  }

  const graph = previous.size > 0
    ? getWorkspaceDeclarationDependencyGraph(previous)
    : undefined;
  if (!graph) {
    return snapshots;
  }
  const oldRegionKeysByUri = new Map<
    string,
    Map<string, DeclarationRegionNode>
  >();
  for (const uri of oldEntries.keys()) {
    const regionsByKey = new Map<string, DeclarationRegionNode>();
    const nodes = graph.getRegions(uri);
    const keys = getParserRegionKeys(nodes.map(node => node.region));
    for (let index = 0; index < nodes.length; index++) {
      regionsByKey.set(keys[index], nodes[index]);
    }
    oldRegionKeysByUri.set(uri, regionsByKey);
  }

  const changedRegionIds: string[] = [];
  for (const uri of changedUris) {
    const entry = currentByUri.get(uri)!;
    const remainingCurrent = new Map<string, number>();
    for (const key of getParserRegionKeys(entry.parsed.regions)) {
      remainingCurrent.set(key, (remainingCurrent.get(key) ?? 0) + 1);
    }
    const nodes = graph.getRegions(uri);
    const oldKeys = getParserRegionKeys(nodes.map(node => node.region));
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      const key = oldKeys[index];
      const remaining = remainingCurrent.get(key) ?? 0;
      if (remaining > 0) {
        remainingCurrent.set(key, remaining - 1);
      } else {
        changedRegionIds.push(node.id);
      }
    }
  }

  const affectedRegionIds = graph.getAffectedRegionsForDeclarationChanges(
    directory,
    [...changesByKey.values()],
    changedRegionIds
  );
  for (const [uri, entry] of currentByUri) {
    const previousSource = previousSources.get(uri)!;
    const oldRegionsByKey = oldRegionKeysByUri.get(uri)!;
    const reusableRegionKeys = new Set<string>();
    for (const [key, region] of getParserRegionKeys(entry.parsed.regions)
      .map((key, index) => [key, entry.parsed.regions[index]] as const)) {
      if (region.kind === 'routine' || !region.syntacticallyComplete) {
        continue;
      }
      const previousNode = oldRegionsByKey.get(key);
      if (
        !previousNode ||
        affectedRegionIds.has(previousNode.id) ||
        previousSource.slice(
          previousNode.region.range.start,
          previousNode.region.range.end
        ) !== entry.source.slice(region.range.start, region.range.end)
      ) {
        continue;
      }
      reusableRegionKeys.add(key);
    }
    if (reusableRegionKeys.size > 0) {
      snapshots.set(uri, {
        source: previousSource,
        parsed: oldEntries.get(uri)!.parsed,
        regionKeys: reusableRegionKeys
      });
    }
  }
  return snapshots;
}

function getParserRegionKeys(
  regions: readonly ParsedDocument['regions'][number][]
): string[] {
  const occurrences = new Map<string, number>();
  return regions.map(region => {
    const identity = `${region.kind}\u0000${region.fingerprint}`;
    const occurrence = occurrences.get(identity) ?? 0;
    occurrences.set(identity, occurrence + 1);
    return getParserRegionKey(region, occurrence);
  });
}

function getWorkspaceCompletions(
  workspaceDocuments: Map<
    string,
    { document: TextDocument; parsed: ParsedDocument }
  >,
  directory: string
): CompletionItem[] {
  let itemsByDirectory = workspaceCompletionItems.get(workspaceDocuments);
  const cachedItems = itemsByDirectory?.get(directory);
  if (cachedItems) {
    return cachedItems;
  }
  const items: CompletionItem[] = [];
  const seen = new Set<string>();
  const add = (
    key: string,
    label: string,
    kind: CompletionItemKind,
    detail: string,
    sortPrefix: string
  ): void => {
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    items.push({
      label,
      kind,
      detail,
      filterText: normalizeTypeName(label),
      sortText: `${sortPrefix}-${normalizeTypeName(label)}`
    });
  };

  for (const [uri, { parsed }] of workspaceDocuments) {
    if (dirname(fileURLToPath(uri)) !== directory) {
      continue;
    }
    for (const type of parsed.symbols.entries.filter(symbol =>
      symbol.kind === 'primitive' ||
      Boolean(
        symbol.declaration &&
        parsed.declarations.includes(symbol.declaration)
      )
    )) {
      add(
        `type:${type.normalizedName}`,
        type.name,
        CompletionItemKind.Class,
        type.kind === 'primitive' ? 'Tipo primitivo' : 'Tipo',
        '0'
      );
      if (type.pluralName !== type.name) {
        add(
          `type:${normalizeTypeName(type.pluralName)}`,
          type.pluralName,
          CompletionItemKind.Class,
          'Tipo no plural',
          '0'
        );
      }
    }
    for (const variable of parsed.globalVariableSymbols.entries.filter(symbol =>
      parsed.globalVariables.includes(symbol.declaration)
    )) {
      add(
        `variable:${variable.normalizedName}`,
        variable.name,
        CompletionItemKind.Variable,
        variable.typeName ? `Variável: ${variable.typeName}` : 'Variável global',
        '1'
      );
    }
    for (const routine of parsed.routines) {
      const bindingId = routine.bindingId ??
        `${routine.name.normalizedName}:${routine.range.start}:${routine.range.end}`;
      const parameters = routine.parameters
        .map(parameter => parameter.type.name)
        .join(', ');
      const detail = `${routine.annotation === 'função' ? 'Função' : 'Rotina'}${parameters ? ` (${parameters})` : ''}`;
      const routineNames = [
        {
          ...routine.name,
          name: routine.qualifier
            ? `${routine.name.name} ${routine.qualifier}`
            : routine.name.name
        },
        ...routine.alternateNames
      ];
      for (const name of routineNames) {
        const label = name.qualifier
          ? `${name.name} ${name.qualifier}`
          : name.name;
        add(
          `routine:${bindingId}:${normalizeTypeName(label)}`,
          label,
          routine.annotation === 'função'
            ? CompletionItemKind.Function
            : CompletionItemKind.Method,
          detail,
          '2'
        );
      }
    }
    for (const type of parsed.symbols.entries.filter(symbol =>
      Boolean(
        symbol.declaration &&
        parsed.declarations.includes(symbol.declaration)
      )
    )) {
      for (const field of type.fields ?? []) {
        if (!field.name) {
          continue;
        }
        add(
          `field:${type.normalizedName}:${field.name.normalizedName}`,
          field.name.name,
          CompletionItemKind.Field,
          `${type.name}: ${field.kind === 'named' ? field.type.name : field.elementType.name}`,
          '3'
        );
      }
    }
  }

  if (!itemsByDirectory) {
    itemsByDirectory = new Map();
    workspaceCompletionItems.set(workspaceDocuments, itemsByDirectory);
  }
  itemsByDirectory.set(directory, items);
  return items;
}

function logProfile(metrics: Record<string, unknown>): void {
  if (profileEnabled) {
    console.log(`[POP-LSP profile] ${JSON.stringify(metrics)}`);
  }
}

function documentParseProgress(
  requestId: number,
  requestDocumentUri: string,
  documentUri: string,
  pass: 'base' | 'contextual'
): NonNullable<ParseOptions['onProgress']> | undefined {
  if (!profileEnabled) {
    return undefined;
  }
  return (phase, state, durationMs) => {
    const message = state === 'start'
      ? `Iniciando ${phase}.`
      : `Finalizado ${phase}. Esta etapa levou ${(durationMs ?? 0).toFixed(2)
      } ms.`;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      documentUri,
      pass,
      phase,
      state,
      message,
      ...(durationMs === undefined ? {} : { durationMs })
    });
  };
}

if (profileEnabled && eventLoopDelay) {
  eventLoopDelay.enable();
  let previousCpuUsage = process.cpuUsage();
  const healthInterval = setInterval(() => {
    const currentCpuUsage = process.cpuUsage();
    const cpuUsage = {
      userMs: (currentCpuUsage.user - previousCpuUsage.user) / 1000,
      systemMs: (currentCpuUsage.system - previousCpuUsage.system) / 1000
    };
    previousCpuUsage = currentCpuUsage;
    const memory = process.memoryUsage();
    logProfile({
      event: 'process-health',
      timestampMs: performance.now(),
      pendingRequests: pendingProfileRequests,
      cpuUserMs: cpuUsage.userMs,
      cpuSystemMs: cpuUsage.systemMs,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
      eventLoopMeanMs: eventLoopDelay.mean / 1e6,
      eventLoopMaxMs: eventLoopDelay.max / 1e6,
      eventLoopP99Ms: eventLoopDelay.percentile(99) / 1e6
    });
    eventLoopDelay.reset();
  }, 5000);
  healthInterval.unref();
  const gcObserver = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      logProfile({
        event: 'garbage-collection',
        timestampMs: entry.startTime,
        durationMs: entry.duration,
        kind: entry.name
      });
    }
  });
  gcObserver.observe({ entryTypes: ['gc'] });
}

function profileRequest<T>(
  name: string,
  handler: (requestId: number) => T | Promise<T>,
  documentUri?: string
): T | Promise<T> {
  if (!profileEnabled) {
    return handler(0);
  }
  const startedAt = performance.now();
  const requestId = ++nextProfileRequestId;
  pendingProfileRequests++;
  logProfile({
    event: 'lsp-request-start',
    requestId,
    name,
    documentUri: documentUri ?? '',
    timestampMs: startedAt,
    pendingRequests: pendingProfileRequests
  });
  logProfile({
    event: 'stage-progress',
    requestId,
    documentUri: documentUri ?? '',
    message: `Iniciando a solicitação LSP "${name}".`
  });
  let requestCompleted = false;
  const watchdog = setTimeout(() => {
    if (requestCompleted) {
      return;
    }
    const memory = process.memoryUsage();
    logProfile({
      event: 'request-watchdog',
      requestId,
      stage: name,
      documentUri: documentUri ?? '',
      startTimeMs: startedAt,
      endTimeMs: performance.now(),
      elapsedMs: performance.now() - startedAt,
      pendingRequests: pendingProfileRequests,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed
    });
  }, slowProfileThresholdMs);
  watchdog.unref();
  const logCompletion = (success: boolean): void => {
    requestCompleted = true;
    clearTimeout(watchdog);
    pendingProfileRequests--;
    const endTimeMs = performance.now();
    const durationMs = endTimeMs - startedAt;
    logProfile({
      event: 'lsp-request',
      requestId,
      name,
      documentUri: documentUri ?? '',
      startTimeMs: startedAt,
      endTimeMs,
      durationMs,
      success,
      pendingRequests: pendingProfileRequests
    });
    logProfile({
      event: 'stage-progress',
      requestId,
      documentUri: documentUri ?? '',
      durationMs,
      message: `Finalizada a solicitação LSP "${name}". Esta etapa levou ${durationMs.toFixed(2)
        } ms.`
    });
    if (durationMs >= slowProfileThresholdMs) {
      const memory = process.memoryUsage();
      logProfile({
        event: 'slow-operation',
        requestId,
        stage: name,
        documentUri: documentUri ?? '',
        startTimeMs: startedAt,
        endTimeMs,
        elapsedMs: durationMs,
        pendingRequests: pendingProfileRequests,
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed
      });
    }
  };
  try {
    const result = handler(requestId);
    if (result instanceof Promise) {
      return result.then(
        value => {
          logCompletion(true);
          return value;
        },
        error => {
          logCompletion(false);
          throw error;
        }
      );
    }
    logCompletion(true);
    return result;
  } catch (error) {
    logCompletion(false);
    throw error;
  }
}

function logDocumentSymbolStage(
  requestId: number,
  documentUri: string,
  stage: string,
  startTimeMs: number,
  metrics: Record<string, number | string | boolean> = {}
): void {
  if (!profileEnabled || requestId === 0) {
    return;
  }
  const endTimeMs = performance.now();
  logProfile({
    event: 'document-symbol-stage',
    requestId,
    documentUri,
    stage,
    startTimeMs,
    endTimeMs,
    durationMs: endTimeMs - startTimeMs,
    ...metrics
  });
}

connection.onInitialize((params: InitializeParams): InitializeResult => {
  const workspaceFoldersCapability =
    params.capabilities.workspace?.workspaceFolders;
  const workspaceFoldersSupported = workspaceFoldersCapability === true;
  startupWorkspaceFolders = params.workspaceFolders?.length
    ? params.workspaceFolders.map(folder => ({ uri: folder.uri }))
    : params.rootUri
      ? [{ uri: params.rootUri }]
      : [];
  return {
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      definitionProvider: true,
      typeDefinitionProvider: true,
      hoverProvider: true,
      documentSymbolProvider: true,
      workspaceSymbolProvider: true,
      referencesProvider: true,
      renameProvider: { prepareProvider: true },
      implementationProvider: true,
      completionProvider: { triggerCharacters: [' '] },
      documentFormattingProvider: true,
      semanticTokensProvider: {
        legend: {
          tokenTypes: [...semanticTokenTypes],
          tokenModifiers: []
        },
        full: true
      },
      workspace: workspaceFoldersSupported
        ? {
          workspaceFolders: {
            supported: true,
            changeNotifications: true
          }
        }
        : undefined
    }
  };
});

connection.languages.semanticTokens.on(params =>
  profileRequest(
    'semantic-tokens',
    async requestId => {
      const document = documents.get(params.textDocument.uri);
      if (!document) {
        return { data: [] };
      }

      const source = document.getText();
      const cachedParse = parsedDocuments.get(document.uri);
      const cachedAnalysis = sourceAnalysisCache.get(document.uri);
      let parsed = cachedAnalysis?.source === source &&
        cachedAnalysis.parsed === cachedParse
        ? cachedParse
        : undefined;
      let indexedDocument = workspaceDocumentIndex?.get(document.uri);
      if (!parsed || !indexedDocument) {
        const workspaceDocuments = await getWorkspaceDocuments(
          requestId,
          document.uri
        );
        indexedDocument = workspaceDocuments.get(document.uri);
        if (
          !parsed &&
          indexedDocument &&
          indexedDocument.document.getText() === source
        ) {
          parsed = indexedDocument.parsed;
        }
      }
      const currentDocument = documents.get(document.uri);
      if (
        !parsed ||
        !indexedDocument ||
        indexedDocument.document.getText() !== source ||
        !currentDocument ||
        currentDocument.getText() !== source
      ) {
        return { data: [] };
      }

      const cachedTokens = semanticTokensCache.get(parsed);
      if (cachedTokens) {
        return cachedTokens;
      }

      const tokenRanges: {
        start: number;
        end: number;
        type: typeof semanticTokenTypes[number];
      }[] = [];
      const addNameTokens = (
        range: { start: number; end: number },
        type: typeof semanticTokenTypes[number]
      ): void => {
        let start = range.start;
        for (const comment of parsed.commentRanges ?? []) {
          if (comment.end <= start || comment.start >= range.end) {
            continue;
          }
          if (comment.start > start) {
            addNameTextTokens(
              start,
              Math.min(comment.start, range.end),
              type
            );
          }
          start = Math.max(start, comment.end);
          if (start >= range.end) {
            return;
          }
        }
        if (start < range.end) {
          addNameTextTokens(start, range.end, type);
        }
      };
      const addNameTextTokens = (
        start: number,
        end: number,
        type: typeof semanticTokenTypes[number]
      ): void => {
        const text = source.slice(start, end);
        const words = /\S+/gu;
        let word: RegExpExecArray | null;
        while ((word = words.exec(text)) !== null) {
          tokenRanges.push({
            start: start + word.index,
            end: start + word.index + word[0].length,
            type
          });
        }
      };
      for (const declaration of parsed.declarations) {
        if (
          declaration.pointedType ||
          declaration.scalarFactorRange ||
          declaration.fields
        ) {
          continue;
        }
        tokenRanges.push(
          {
            ...declaration.articleRange,
            type: 'popTypeArticle'
          },
          ...(declaration.baseArticleRange
            ? [{
              ...declaration.baseArticleRange,
              type: 'popTypeArticle' as const
            }]
            : []),
          {
            ...declaration.operatorRange,
            type: 'popSimpleTypeOperator'
          },
          {
            start: declaration.range.end - 1,
            end: declaration.range.end,
            type: 'popTypeTerminator'
          }
        );
        addNameTokens(
          declaration.name.range,
          'popTypeDeclarationName'
        );
      }

      tokenRanges.sort((left, right) => left.start - right.start);
      const builder = new SemanticTokensBuilder();
      for (const token of tokenRanges) {
        if (
          token.start < 0 ||
          token.end > source.length ||
          token.start >= token.end
        ) {
          continue;
        }
        const position = document.positionAt(token.start);
        builder.push(
          position.line,
          position.character,
          token.end - token.start,
          semanticTokenTypeIndex.get(token.type)!,
          0
        );
      }
      const semanticTokens = builder.build();
      semanticTokensCache.set(parsed, semanticTokens);
      logProfile({
        event: 'semantic-tokens',
        requestId,
        documentUri: document.uri,
        tokens: tokenRanges.length,
        cacheHit: false
      });
      return semanticTokens;
    },
    params.textDocument.uri
  )
);

connection.onDocumentFormatting(params => profileRequest('formatting', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return [];
  }
  await getWorkspaceDocuments(requestId, document.uri);
  const analysisRevision = workspaceRevision;
  await resolveAllSemanticInDocument(document.uri);
  if (!isCurrentDocumentContent(document)) {
    return [];
  }
  await getWorkspaceDocuments(requestId, document.uri);
  if (workspaceRevision !== analysisRevision) {
    return [];
  }
  const original = document.getText();
  const analysis = sourceAnalysisCache.get(document.uri);
  const cachedParse = analysis?.source === original
    ? analysis.parsed
    : undefined;
  const formatted = formatDocument(original, cachedParse);
  if (formatted === original) {
    return [];
  }
  return [TextEdit.replace({
    start: document.positionAt(0),
    end: document.positionAt(original.length)
  }, formatted)];
}));

function getReservedInstructionHover(
  node: SyntaxNode | undefined,
  source: string,
  offset: number
): { value: string; start: number; end: number } | undefined {
  if (!node) {
    return undefined;
  }
  let keyword: string | undefined;
  let value: string | undefined;
  if (node.loopInstruction) {
    keyword = {
      iterate: 'itere',
      repeat: 'reitere',
      break: 'pare'
    }[node.loopInstruction.kind];
    value = {
      iterate: 'A instrução *Itere* inicia um laço de repetição. Quando o laço começa na primeira linha do corpo da rotina, a instrução *Itere* pode ser omitida.',
      repeat: 'A instrução *Reitere* direciona o fluxo de execução de volta ao início do laço de repetição atual.',
      break: 'A instrução *Pare* abandona o laço de repetição atual e transfere a execução para a primeira linha após o bloco de repetição.'
    }[node.loopInstruction.kind];
  } else if (node.returnStatement?.kind === 'return') {
    keyword = 'retorne';
    value = 'A instrução *Retorne* abandona a rotina atual e devolve o controle de execução à linha seguinte da rotina que a chamou.';
  } else if (node.kind === 'process') {
    keyword = 'processe';
    value = [
      'A instrução *Processe* invoca funções externas (como funções exportadas por DLLs) ou indiretas (por meio de ponteiros).',
      '',
      '**Invocação de função externa**',
      '',
      '```',
      'Processe "biblioteca.dll" "função.dll".',
      '```',
      '',
      '**Invocação de função indireta**',
      '',
      '```',
      'Processe o ponteiro.',
      '```'
    ].join('\n');
  } else if (node.memoryAllocation) {
    const statement = source.slice(node.range.start, node.range.end);
    const match = /^\s*(aloque\s+memória)/iu.exec(statement);
    if (!match) {
      return undefined;
    }
    const start = node.range.start + match[0].length - match[1].length;
    const end = start + match[1].length;
    if (offset < start || offset >= end) {
      return undefined;
    }
    return {
      value: [
        'A instrução *Aloque memória* aloca memória para um parâmetro, uma variável local ou global, ou um tipo derivado de `ponteiro`, `lista` ou `listas`.',
        '',
        '**Exemplos**',
        '',
        '```pop',
        'Aloque memória para um ponteiro.',
        'Aloque memória para a lista.',
        'Aloque memória para as listas.',
        '```'
      ].join('\n'),
      start,
      end
    };
  } else if (node.memoryDeallocation) {
    keyword = source.slice(node.range.start, node.range.end)
      .trimStart()
      .match(/^\p{L}+/u)?.[0]
      .toLocaleLowerCase('pt-BR');
    value = [
      'As palavras-chave *Desaloque*, *Destrua* e *Desassocie* liberam a memória previamente alocada para um tipo.',
      '',
      '**Exemplos**',
      '',
      '```pop',
      'Desassocie o ponteiro.',
      'Desaloque a lista.',
      'Destrua as listas.',
      '```'
    ].join('\n');
  } else if (node.simpleInstruction?.kind === 'decode') {
    keyword = 'decodifique';
    value = [
      'A instrução *Decodifique* acrescenta trechos de código hexadecimal diretamente ao corpo da rotina.',
      '',
      '**Exemplos**',
      '',
      '```',
      'Decodifique $DEADBEEF.',
      'Decodifique $BebaCafe.',
      '```'
    ].join('\n');
  } else if (node.simpleInstruction?.kind === 'push') {
    keyword = 'empilhe';
    value = [
      'A instrução *Empilhe* empilha na pilha (*stack*) um valor de 1, 2 ou 4 bytes.',
      '',
      '**Exemplos**',
      '',
      '```',
      'Empilhe 123.',
      'Empilhe a variável.',
      '```'
    ].join('\n');
  } else if (node.preservedParameter) {
    keyword = 'preserve';
    value = [
      'A instrução *Preserve* cria uma cópia temporária do parâmetro ou da variável para permitir modificações sem alterar o conteúdo original do símbolo.',
      '',
      '**Exemplo**',
      '',
      '```',
      'Preserve o identificador.',
      '```'
    ].join('\n');
  }
  if (!keyword || !value) {
    return undefined;
  }

  const statement = source.slice(node.range.start, node.range.end);
  const match = /^\s*(\p{L}+)/u.exec(statement);
  if (!match || match[1].toLocaleLowerCase('pt-BR') !== keyword) {
    return undefined;
  }
  const start = node.range.start + match[0].length - match[1].length;
  const end = start + match[1].length;
  return offset >= start && offset < end
    ? { value, start, end }
    : undefined;
}

const definiteArticleHover =
  'Os artigos e pronomes *o*, *a*, *os*, *as*, *este*, *esta*, *estes* e *estas* são utilizados para:\n\n1. Declarar uma variável global.\n2. Fazer referência a um parâmetro, tipo ou variável global declarado anteriormente.\n\n**Exemplos**\n\n```pop\nO valor é um byte.\nIncremente o valor.\n```';
const indefiniteArticleHover =
  'Os artigos e pronomes *um*, *uma*, *uns*, *umas*, *esse*, *essa*, *esses* e *essas* são utilizados para declarar um novo tipo.\n\n**Exemplos**\n\n```pop\nUm valor é um byte.\nIncremente um valor.\nRotina para que se faça algo com um byte denominado valor:\n```';
const languageKeywordHovers = new Map<string, string>([
  ...['o', 'a', 'os', 'as', 'este', 'esta', 'estes', 'estas'].map(word =>
    [word, definiteArticleHover] as const
  ),
  ...['um', 'uma', 'uns', 'umas', 'esse', 'essa', 'esses', 'essas'].map(word =>
    [word, indefiniteArticleHover] as const
  ),
  ...['denominado', 'denominada', 'denominados', 'denominadas'].map(word => [
    word,
    'As palavras-chave *denominado*, *denominada*, *denominados* e *denominadas* nomeiam campos de estruturas, variáveis locais e parâmetros em cabeçalhos de rotinas e funções.\n\n**Exemplos**\n\n```pop\nUm tipo é uma estrutura com\n  Um campo denominado nome.\n\nRotina para que se use um parâmetro denominado x:\n  Atribua o x para uma variável local denominada y.\n```'
  ] as const),
  [
    'original',
    'A palavra-chave *original* acessa a cópia de uma variável ou parâmetro protegida anteriormente pela instrução *Preserve*. Após preservar uma variável, referências a seu nome original podem ser modificadas sem alterar a cópia acessada por *original*.\n\n**Exemplo**\n\n```pop\nPreserve a variável.\nAltere a variável original.\n```'
  ],
  [
    'endereçamento',
    'A keyword *endereçamento* é utilizada para se obter o endereço de um tipo ou variável.\n\n**Exemplos**\n\n```pop\no endereçamento dum byte.\no endereçamento deste número.\n```'
  ],
  [
    'magnitude',
    'A keyword *magnitude* é utilizada para se obter o tamanho (em bytes) de um tipo ou variável.\n\n**Exemplos**\n\n```pop\na magnitude dum byte.\na magnitude deste número.\n```'
  ],
  ...['tal', 'como', 'qual'].map(word => [
    word,
    'Em Português Puro, a conversão de dados geralmente é feita de forma explícita.\n\n**Exemplos**\n\n```pop\nConverta o número para uma string denominada valor.\nConverta a string para um número denominado quantidade.\n```\n\nApesar disso é possível "forçar" o compilador a tratar um tipo de dado como sendo outro tipo.\nPara fazer isto é necessário utilizar a expressão *tal como* ou *tal qual*.\n\n**Exemplos**\n\n```pop\nAtribua o byte à cifra binária tal como [se ele fosse] um byte.\nConverta a string tal qual uma cifra hexadecimal para um texto hexadecimal.\nConverta o ponteiro para uma string tal qual uma cifra hexadecimal.\nConverta o trecho tal como [se ele fosse] uma cifra hexadecimal para um texto hexadecimal.\nDestrinche a variável global tal como [se ela fosse] uma variável.\nDestrinche o campo tal como [se ele fosse] uma variável.\nDisjuncione logicamente o ponteiro tal como [se ele fosse] um número com o número.\nInicie a folha tal como [se ela fosse] uma folha no modo retrato.\nRedimensione a caixa arredondada tal como [se ela fosse] uma caixa usando a fração.\n```'
  ] as const),
  ...['deste', 'desta', 'destes', 'destas'].map(word => [
    word,
    'Os operadores *deste*, *desta*, *destes* e *destas* são utilizados para se acessar um campo de lista ou estrutura.\n\n**Exemplos**\n\n```pop\no nome deste cliente.\no caractere inicial desta string.\na primeira aba destas abas.\no próximo item destes itens.\n```'
  ] as const),
  ...['dum', 'duma', 'duns', 'dumas'].map(word => [
    word,
    'Os operadores *dum*, *duma*, *duns* e *dumas* são utilizados para criar um tipo estruturado (lista ou estrutura) e acessar seu campo em seguida.\n\n**Exemplos**\n\n```pop\no nome dum cliente.\no caractere inicial duma string.\na primeira aba dumas abas.\no próximo item duns itens.\n```'
  ] as const)
]);
const listFieldOperatorWords = new Set([
  'primeiro', 'primeira', 'próximo', 'próxima', 'anterior', 'último', 'última'
]);
const listFieldOperatorHover =
  'Os operadores *primeiro*, *primeira*, *próximo*, *próxima*, *anterior*, *último* e *última* são utilizados para se acessar campos de listas.\n\n**Exemplos**\n\n```pop\nA primeira aba destas abas.\nO primeiro item destes itens.\nA próxima aba destas abas.\nA última aba destas abas.\nA aba anterior destas abas.\n```';

function getLanguageKeywordHover(
  parsedDocument: ParsedDocument,
  source: string,
  offset: number
): { value: string; start: number; end: number } | undefined {
  const comments = parsedDocument.commentRanges ?? [];
  let lower = 0;
  let upper = comments.length;
  while (lower < upper) {
    const middle = Math.floor((lower + upper) / 2);
    if (comments[middle].start <= offset) {
      lower = middle + 1;
    } else {
      upper = middle;
    }
  }
  const comment = comments[lower - 1];
  if (comment && offset < comment.end) {
    return undefined;
  }
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1;
  let inString = false;
  for (let index = lineStart; index < offset; index++) {
    if (source[index] !== '"') {
      continue;
    }
    if (inString && source[index + 1] === '"') {
      index++;
    } else {
      inString = !inString;
    }
  }
  if (inString) {
    return undefined;
  }

  const isLetter = (character: string | undefined): boolean =>
    character !== undefined && /[\p{L}\p{M}]/u.test(character);
  if (!isLetter(source[offset])) {
    return undefined;
  }
  let start = offset;
  let end = offset + 1;
  while (isLetter(source[start - 1])) {
    start--;
  }
  while (isLetter(source[end])) {
    end++;
  }
  const word = source.slice(start, end).toLocaleLowerCase('pt-BR');

  let value = languageKeywordHovers.get(word);
  if (
    !value &&
    listFieldOperatorWords.has(word) &&
    parsedDocument.routines.some(routine =>
      routine.listSpecialFieldAccesses.some(access =>
        access.reference.range.start <= start &&
        access.reference.range.end >= end
      )
    )
  ) {
    value = listFieldOperatorHover;
  }
  return value ? { value, start, end } : undefined;
}

function getDerivedTypeHoverDetails(
  type: TypeSymbol,
  symbols: ParsedDocument['symbols']
): string[] {
  const details = [
    type.kind === 'scalar' ? 'Tipo escalar derivado.' : 'Tipo derivado.',
    type.baseType ? `Tipo base: \`${type.baseType.name}\`.` : undefined,
    type.pointedType
      ? `Tipo apontado: \`${type.pointedType.name}\`.`
      : undefined,
    type.scalarFactor
      ? `Fator escalar: \`${type.scalarFactor}\`.`
      : undefined
  ].filter((line): line is string => Boolean(line));
  const fields = getTypeHoverFields(type, symbols);

  if (fields.length > 0) {
    details.push('', '**Campos**', ...fields);
  }
  return details;
}

function formatTypeHoverFields(
  fields: NonNullable<TypeSymbol['fields']>
): string[] {
  return fields.map(field =>
    field.kind === 'named'
      ? `- \`${field.type.name}\`${field.name.name !== field.type.name ? ` ${field.name.name}` : ''}`
      : `- \`${field.elementType.name}\` ${field.count}${field.name ? ` ${field.name.name}` : ''}`
  );
}

function getTypeHoverFields(
  type: TypeSymbol,
  symbols: ParsedDocument['symbols']
): string[] {
  const fields: string[] = [];
  const visited = new Set<TypeSymbol>();
  let current: TypeSymbol | undefined = type;
  while (current && !visited.has(current)) {
    visited.add(current);
    fields.push(...formatTypeHoverFields(current.fields ?? []));
    current = current.baseType
      ? symbols.lookup(current.baseType.name)
      : undefined;
  }
  return fields;
}

function getVariableHoverFieldDetails(
  typeName: string,
  symbols: ParsedDocument['symbols'],
  ownFields?: TypeSymbol['fields']
): string[] {
  const fields = ownFields ? formatTypeHoverFields(ownFields) : [];
  const type = symbols.lookup(typeName);
  if (type) {
    fields.push(...getTypeHoverFields(type, symbols));
  }
  return fields.length > 0 ? ['', '**Campos**', ...fields] : [];
}

connection.onHover(params => profileRequest('hover', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const offset = document.offsetAt(params.position);
  const workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'request',
    document
  )) {
    return undefined;
  }
  const parsedDocument = workspaceDocumentIndex?.get(document.uri)?.parsed ??
    workspaceDocuments.get(document.uri)?.parsed ??
    parsedDocuments.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }
  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    documentAnalysisProfiler(requestId, document.uri)
  );
  const instructionHover = getReservedInstructionHover(
    analysis.getNodeAt(offset),
    document.getText(),
    offset
  );
  if (instructionHover) {
    return {
      contents: { kind: MarkupKind.Markdown, value: instructionHover.value },
      range: {
        start: document.positionAt(instructionHover.start),
        end: document.positionAt(instructionHover.end)
      }
    };
  }
  const keywordHover = getLanguageKeywordHover(
    parsedDocument,
    document.getText(),
    offset
  );
  if (keywordHover) {
    return {
      contents: { kind: MarkupKind.Markdown, value: keywordHover.value },
      range: {
        start: document.positionAt(keywordHover.start),
        end: document.positionAt(keywordHover.end)
      }
    };
  }
  const reference = analysis.findReferenceAt(
    offset
  );
  const symbol = reference && analysis.getSymbol(reference);
  if (!reference || !symbol) {
    return undefined;
  }

  let declarationNodes = analysis.getDeclarationNodes(reference);
  if (declarationNodes.length === 0) {
    const refreshedWorkspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    const directory = dirname(fileURLToPath(document.uri));
    const declaration = getWorkspaceAnalysisIndex(
      refreshedWorkspaceDocuments,
      requestId,
      document.uri
    ).getDeclaration(directory, reference, document.uri);
    const owner = declaration &&
      refreshedWorkspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      const ownerAnalysis = getDocumentAnalysis(
        owner.parsed,
        owner.document.getText().length,
        documentAnalysisProfiler(requestId, document.uri, owner.document.uri)
      );
      declarationNodes = ownerAnalysis.getDeclarationNodes(
        declaration.reference
      );
    }
  }

  let contents: string | undefined;
  if (reference.kind === 'type') {
    const normalizedName = normalizeTypeName(reference.name);
    const primitiveName = normalizedName === 'byte' || normalizedName === 'bytes'
      ? 'byte'
      : normalizedName === 'estrutura' || normalizedName === 'estruturas'
        ? 'estrutura'
        : undefined;
    if (primitiveName === 'byte') {
      contents = [
        '*byte*',
        '',
        'Tipo primitivo',
        'Representa um valor inteiro sem sinal de 8 bits.',
        '',
        '*Intervalo de valores*',
        '`0` a `255`',
        '',
        '*Tamanho*',
        '`1 byte`'
      ].join('\n');
    } else if (primitiveName === 'estrutura') {
      contents = [
        '*estrutura*',
        '',
        'Tipo primitivo',
        'Representa um tipo de dado composto, formado por um conjunto de campos que podem possuir diferentes tipos de dados.',
        '',
        '*Características*',
        '',
        '- Permite agrupar diferentes campos em uma única unidade de dados.',
        '- Cada campo possui seu próprio tipo.',
        '- Os campos são acessíveis individualmente.'
      ].join('\n');
    } else {
      const type = parsedDocument.symbols.lookup(reference.name);
      if (type) {
        contents = [
          `**${type.name}**`,
          '',
          ...getDerivedTypeHoverDetails(type, parsedDocument.symbols)
        ].join('\n');
      }
    }
  } else {
    const declarationNode = declarationNodes.find(node =>
      node.globalVariableDeclaration ||
      node.parameterDeclaration ||
      node.localVariableDeclaration ||
      node.fieldDeclaration ||
      node.computedFieldDeclaration
    ) ?? declarationNodes[0];
    if (declarationNode?.globalVariableDeclaration) {
      const variable = declarationNode.globalVariableDeclaration;
      const typeName = variable.type?.name ??
        variable.inferredTypeName ??
        'desconhecido';
      contents = [
        `**${variable.name.name}**`,
        '',
        'Variável global',
        '',
        `Tipo: \`${typeName}\``,
        ...getVariableHoverFieldDetails(
          typeName,
          parsedDocument.symbols,
          variable.fields
        )
      ].join('\n');
    } else if (declarationNode?.parameterDeclaration) {
      const parameter = declarationNode.parameterDeclaration;
      const type = parsedDocument.symbols.lookup(parameter.type.name);
      const typeDetails = type && type.kind !== 'primitive'
        ? getDerivedTypeHoverDetails(type, parsedDocument.symbols)
        : [];
      contents = [
        `**${parameter.name.name}**`,
        '',
        'Parâmetro',
        '',
        `Tipo: \`${parameter.type.name}\``,
        ...(typeDetails.length > 0 ? ['', ...typeDetails] : [])
      ].join('\n');
    } else if (declarationNode?.localVariableDeclaration) {
      const variable = declarationNode.localVariableDeclaration;
      contents = [
        `**${variable.name.name}**`,
        '',
        'Variável local',
        '',
        `Tipo: \`${variable.type.name}\``,
        ...getVariableHoverFieldDetails(
          variable.type.name,
          parsedDocument.symbols
        )
      ].join('\n');
    } else if (declarationNode?.fieldDeclaration) {
      const field = declarationNode.fieldDeclaration;
      contents = field.kind === 'named'
        ? [
          `**${field.name.name}**`,
          '',
          'Campo',
          '',
          `Tipo: \`${field.type.name}\``,
          ...getVariableHoverFieldDetails(
            field.type.name,
            parsedDocument.symbols
          )
        ].join('\n')
        : field.name
          ? [
            `**${field.name.name}**`,
            '',
            'Campo de lista',
            '',
            `Tipo dos elementos: \`${field.elementType.name}\``,
            '',
            `Quantidade: \`${field.count}\``,
            ...getVariableHoverFieldDetails(
              field.elementType.name,
              parsedDocument.symbols
            )
          ].join('\n')
          : undefined;
    } else if (declarationNode?.computedFieldDeclaration) {
      const computedField = declarationNode.computedFieldDeclaration;
      contents = computedField
        ? `**${computedField.name.name}**\n\nCampo calculado\n\nEstrutura: \`${computedField.structureType.name}\`${computedField.valueType ? `\n\nTipo do valor: \`${computedField.valueType.name}\`` : ''}`
        : undefined;
    } else {
      let owner: SyntaxNode | undefined = declarationNode;
      while (
        owner &&
        !owner.routineDeclaration &&
        owner.parentId !== undefined
      ) {
        owner = analysis.nodes.get(owner.parentId);
      }
      const routine = owner?.routineDeclaration;
      if (routine) {
        const routineKind = routine.isBooleanFunction
          ? 'Função para que se determine se'
          : routine.computedField
            ? 'Função para que se'
            : 'Rotina para que se';
        const parameters = routine.parameters.map(parameter =>
          `um(a) ${parameter.type.name}${parameter.name.name !== parameter.type.name ? ` denominado(a) ${parameter.name.name}` : ''}`
        );
        contents = `**${routineKind} ${routine.name.name.trim()}**${routine.qualifier ? ` ${routine.qualifier}` : ''}${parameters.length > 0 ? `\n\nParâmetros: ${parameters.join(' e ')}` : ''}`;
      }
    }
  }

  if (!contents) {
    return undefined;
  }
  return {
    contents: { kind: MarkupKind.Markdown, value: contents },
    range: {
      start: document.positionAt(reference.range.start),
      end: document.positionAt(reference.range.end)
    }
  };
}));

connection.onCompletion((params: CompletionParams) =>
  profileRequest('completion', async requestId => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
      return [];
    }
    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    if (!await ensureSemanticAtOffset(
      document.uri,
      document.offsetAt(params.position),
      'request',
      document
    )) {
      return [];
    }
    const currentWorkspaceDocuments = workspaceDocumentIndex ??
      workspaceDocuments;
    const parsedDocument = currentWorkspaceDocuments.get(document.uri)?.parsed;
    if (!parsedDocument) {
      return [];
    }

    const analysis = getDocumentAnalysis(
      parsedDocument,
      document.getText().length,
      documentAnalysisProfiler(requestId, document.uri)
    );
    const directory = dirname(fileURLToPath(document.uri));
    const items = [...getWorkspaceCompletions(workspaceDocuments, directory)];
    const scope = analysis.getScopeAt(document.offsetAt(params.position));
    const routine = scope?.kind === 'routine'
      ? analysis.nodes.get(scope.ownerNodeId)?.routineDeclaration
      : undefined;
    if (routine) {
      const localVariables = [
        ...routine.parameters,
        ...routine.preservedParameters
          .filter(preserved => preserved.scope !== undefined)
          .map(preserved => preserved.parameter),
        ...(routine.returnParameter ? [routine.returnParameter] : []),
        ...routine.localVariables,
        ...routine.calls.flatMap(call => call.localVariables ?? []),
        ...routine.processes.flatMap(process =>
          process.returnVariable ? [process.returnVariable] : []
        )
      ];
      const seenLocals = new Set<string>();
      for (const variable of localVariables) {
        const key = normalizeTypeName(variable.name.name);
        if (seenLocals.has(key)) {
          continue;
        }
        seenLocals.add(key);
        items.push({
          label: variable.name.name,
          kind: CompletionItemKind.Variable,
          detail: `Variável local: ${variable.type.name}`,
          filterText: key,
          sortText: `0-${key}`
        });
      }
    }
    return items;
  })
);

function hasOpenDocumentSourceChanges(): boolean {
  for (const document of documents.all()) {
    const source = document.getText();
    const analysis = sourceAnalysisCache.get(document.uri);
    if (analysis) {
      if (analysis.source !== source) {
        return true;
      }
      continue;
    }

    const indexedDocument = workspaceDocumentIndex?.get(document.uri)?.document;
    if (!indexedDocument || indexedDocument.getText() !== source) {
      return true;
    }
  }
  return false;
}

function isCurrentDocumentContent(document: TextDocument): boolean {
  const currentDocument = documents.get(document.uri);
  return currentDocument?.version === document.version &&
    currentDocument.getText() === document.getText();
}

function updateDocumentSymbols(forceWorkspaceRefresh = false): Promise<void> {
  documentSymbolsUpdatePending = true;
  workspaceInvalidationPending ||= forceWorkspaceRefresh;
  if (documentSymbolsUpdatePromise) {
    return documentSymbolsUpdatePromise;
  }

  const updatePromise = (async () => {
    while (documentSymbolsUpdatePending) {
      documentSymbolsUpdatePending = false;
      const forceRefresh = workspaceInvalidationPending;
      workspaceInvalidationPending = false;
      if (forceRefresh || hasOpenDocumentSourceChanges()) {
        invalidateWorkspaceDocuments();
      }
      await publishOpenDocumentDiagnostics();
    }
  })();
  documentSymbolsUpdatePromise = updatePromise;
  void updatePromise.then(
    () => finishDocumentSymbolsUpdate(updatePromise),
    () => finishDocumentSymbolsUpdate(updatePromise)
  );
  return updatePromise;
}

function scheduleDocumentChangeUpdate(): void {
  if (documentChangeUpdateTimer) {
    clearTimeout(documentChangeUpdateTimer);
  }
  documentChangeUpdateTimer = setTimeout(() => {
    documentChangeUpdateTimer = undefined;
    void updateDocumentSymbols();
  }, 120);
}

function finishDocumentSymbolsUpdate(updatePromise: Promise<void>): void {
  if (documentSymbolsUpdatePromise !== updatePromise) {
    return;
  }
  documentSymbolsUpdatePromise = undefined;
  if (documentSymbolsUpdatePending) {
    void updateDocumentSymbols();
  }
}

interface DecodedPopSource {
  source: string;
  requiresWindows1252Conversion: boolean;
}

function decodePopSource(
  contentBytes: Uint8Array,
  forceWindows1252 = false
): DecodedPopSource {
  if (forceWindows1252) {
    return {
      source: new TextDecoder('windows-1252').decode(contentBytes),
      requiresWindows1252Conversion: false
    };
  }

  try {
    const source = new TextDecoder('utf-8', { fatal: true }).decode(contentBytes);

    const hasUtf8Bom =
      contentBytes[0] === 0xef &&
      contentBytes[1] === 0xbb &&
      contentBytes[2] === 0xbf;

    const hasNonAscii = [...source].some(
      (char) => char.codePointAt(0)! > 0x7f
    );

    return {
      source,
      requiresWindows1252Conversion: hasUtf8Bom || hasNonAscii
    };
  } catch (error) {
    if (!(error instanceof TypeError)) {
      throw error;
    }

    return {
      source: new TextDecoder('windows-1252').decode(contentBytes),
      requiresWindows1252Conversion: false
    };
  }
}

function promptForWindows1252Conversion(uri: string): void {
  if (utf8EncodingPromptsSent.has(uri)) {
    return;
  }
  utf8EncodingPromptsSent.add(uri);
  void connection.sendNotification('pop/utf8FileDetected', { uri }).catch(error => {
    utf8EncodingPromptsSent.delete(uri);
    connection.console.error(
      `Could not ask the client to convert "${uri}" to Windows-1252: ${error instanceof Error ? error.message : String(error)
      }`
    );
  });
}

async function publishOpenDocumentDiagnostics(): Promise<void> {
  const startedAt = profileEnabled ? performance.now() : 0;
  const openDocuments = documents.all();
  logProfile({
    event: 'document-update-start',
    timestampMs: startedAt,
    openDocuments: openDocuments.length,
    pendingRequests: pendingProfileRequests
  });
  const workspaceDocuments = await getWorkspaceDocuments();
  const duplicateDeclarations = getWorkspaceDuplicateDeclarations(
    [...workspaceDocuments].map(([uri, { parsed }]) => ({
      uri,
      directory: dirname(fileURLToPath(uri)),
      parsed
    }))
  );
  workspaceDuplicateDeclarationsByUri = duplicateDeclarations;
  for (const document of openDocuments) {
    const currentDocument = documents.get(document.uri);
    const indexedDocument = workspaceDocuments.get(document.uri);
    if (
      !currentDocument ||
      !indexedDocument ||
      !isCurrentDocumentSnapshot(
        document.version,
        currentDocument.version,
        indexedDocument.document.version
      )
    ) {
      if (profileEnabled) {
        logProfile({
          event: 'diagnostics-skipped-stale-snapshot',
          documentUri: document.uri,
          capturedVersion: document.version,
          currentVersion: currentDocument?.version ?? -1,
          indexedVersion: indexedDocument?.document.version ?? -1
        });
      }
      continue;
    }
    const parsedDocument = indexedDocument.parsed;
    if (!parsedDocument) {
      continue;
    }
    parsedDocuments.set(currentDocument.uri, parsedDocument);
    publishDiagnostics(
      currentDocument,
      parsedDocument,
      duplicateDeclarations.get(currentDocument.uri) ?? [],
      (sourceAnalysisCache.get(currentDocument.uri)?.semantics
        ?.unresolvedStatements ?? 0) > 0
    );
  }
  if (profileEnabled) {
    logProfile({
      event: 'document-update',
      startTimeMs: startedAt,
      endTimeMs: performance.now(),
      durationMs: performance.now() - startedAt,
      openDocuments: openDocuments.length,
      indexedDocuments: workspaceDocuments.size
    });
  }
}

function invalidateWorkspaceDocuments(): void {
  if (workspaceDocumentIndex) {
    previousWorkspaceDocumentIndex = workspaceDocumentIndex;
  }
  workspaceDocumentIndex = undefined;
  workspaceRevision++;
}

function publishDiagnostics(
  document: TextDocument,
  parsedDocument: ParsedDocument,
  duplicateDeclarations: WorkspaceDuplicateDeclaration[] = [],
  semanticIncomplete = false
): void {
  const diagnostics: Diagnostic[] = parsedDocument.diagnostics.map(diagnostic => ({
    severity: diagnostic.severity === 'hint'
      ? DiagnosticSeverity.Hint
      : DiagnosticSeverity.Error,
    range: {
      start: document.positionAt(diagnostic.range.start),
      end: document.positionAt(diagnostic.range.end)
    },
    message: diagnostic.message,
    source: 'pop'
  }));
  for (const duplicate of duplicateDeclarations) {
    diagnostics.push({
      severity: DiagnosticSeverity.Error,
      range: {
        start: document.positionAt(duplicate.range.start),
        end: document.positionAt(duplicate.range.end)
      },
      message: `Identificador "${duplicate.name}" (${duplicate.kind}) já declarado neste diretório.`,
      source: 'pop'
    });
  }
  if (semanticIncomplete) {
    const position = document.positionAt(0);
    diagnostics.push({
      severity: DiagnosticSeverity.Hint,
      range: { start: position, end: position },
      message: semanticIncompleteDiagnosticMessage,
      source: 'pop'
    });
  }
  connection.sendDiagnostics({
    uri: document.uri,
    version: document.version,
    diagnostics
  });
}

function publishSemanticIncompleteHint(document: TextDocument): void {
  const position = document.positionAt(0);
  connection.sendDiagnostics({
    uri: document.uri,
    version: document.version,
    diagnostics: [{
      severity: DiagnosticSeverity.Hint,
      range: { start: position, end: position },
      message: semanticIncompleteDiagnosticMessage,
      source: 'pop'
    }]
  });
}

documents.onDidOpen(({ document }) => {
  parsedDocuments.delete(document.uri);
  if (extname(fileURLToPath(document.uri)).toLocaleLowerCase() === '.pop') {
    publishSemanticIncompleteHint(document);
  }
  if (profileEnabled) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'open',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  const documentPath = fileURLToPath(document.uri);
  const documentDirectory = dirname(documentPath);
  const directoryAlreadyIndexed = [...workspaceDirectorySnapshots.keys()]
    .some(directory =>
      getWorkspacePathKey(directory) === getWorkspacePathKey(documentDirectory)
    );
  void updateDocumentSymbols(
    extname(documentPath).toLocaleLowerCase() === '.pop' &&
      !directoryAlreadyIndexed
  );
  if (extname(documentPath).toLocaleLowerCase() === '.pop') {
    scheduleIdleSemanticSweep(documentDirectory);
  }
});

documents.onDidChangeContent(({ document }) => {
  parsedDocuments.delete(document.uri);
  if (extname(fileURLToPath(document.uri)).toLocaleLowerCase() === '.pop') {
    publishSemanticIncompleteHint(document);
    scheduleIdleSemanticSweep(dirname(fileURLToPath(document.uri)));
  }
  if (profileEnabled) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'change',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  scheduleDocumentChangeUpdate();
});

documents.onDidSave(({ document }) => {
  if (profileEnabled) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'save',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  const uri = document.uri.toString();
  if (windows1252EncodedFiles.delete(uri)) {
    utf8EncodingPromptsSent.delete(uri);
  }
  void updateDocumentSymbols();
});

documents.onDidClose(({ document }) => {
  parsedDocuments.delete(document.uri);
  if (profileEnabled) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'close',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  connection.sendDiagnostics({ uri: document.uri, diagnostics: [] });
  void updateDocumentSymbols(true);
});

connection.onDidChangeWatchedFiles(() => {
  void updateDocumentSymbols(true);
});

connection.onNotification(
  'pop/semanticViewport',
  async (params: SemanticViewportParams) => {
    const document = documents.get(params.uri);
    if (!document) {
      return;
    }
    try {
      await getWorkspaceDocuments(0, params.uri);
      const currentDocument = documents.get(params.uri);
      if (
        !currentDocument ||
        currentDocument.version !== params.version
      ) {
        return;
      }
      const cursorOffset = currentDocument.offsetAt(params.position);
      enqueueSemanticNeighborhood(params.uri, cursorOffset, 2);
      for (const range of params.visibleRanges) {
        enqueueSemanticRange(
          params.uri,
          currentDocument.offsetAt(range.start),
          currentDocument.offsetAt(range.end)
        );
      }
      scheduleIdleSemanticSweep(
        dirname(fileURLToPath(currentDocument.uri))
      );
    } catch (error) {
      connection.console.error(
        `Could not process semantic viewport for ${params.uri}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
);

connection.onNotification(
  'pop/encodingConverted',
  (params: { uri: string }) => {
    windows1252EncodedFiles.add(params.uri);
    void updateDocumentSymbols(true);
  }
);

connection.onNotification(
  'workspace/didChangeWorkspaceFolders',
  (params: DidChangeWorkspaceFoldersParams) => {
    const workspaceFolders = new Map(
      startupWorkspaceFolders.map(folder => [folder.uri, folder])
    );
    for (const folder of params.event.removed) {
      workspaceFolders.delete(folder.uri);
    }
    for (const folder of params.event.added) {
      workspaceFolders.set(folder.uri, { uri: folder.uri });
    }
    startupWorkspaceFolders = [...workspaceFolders.values()];
    void updateDocumentSymbols(true);
  }
);

connection.onInitialized(async () => {
  const initializationStartedAt = profileEnabled ? performance.now() : 0;
  invalidateWorkspaceDocuments();
  const workspaceDocuments = await getWorkspaceDocuments();
  for (const document of documents.all()) {
    const indexedDocument = workspaceDocuments.get(document.uri);
    if (indexedDocument) {
      parsedDocuments.set(document.uri, indexedDocument.parsed);
    }
  }
  await publishOpenDocumentDiagnostics();
  logProfile({
    event: 'workspace-initialization',
    startTimeMs: initializationStartedAt,
    endTimeMs: performance.now(),
    durationMs: performance.now() - initializationStartedAt,
    openDocuments: documents.all().length,
    indexedDocuments: workspaceDocumentIndex?.size ?? 0
  });
});

connection.onDefinition(params => profileRequest('definition', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }

  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'request',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = workspaceDocumentIndex ??
    initialWorkspaceDocuments;
  const parsedDocument = workspaceDocuments.get(document.uri)?.parsed ??
    parsedDocuments.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }
  const documentDirectory = dirname(fileURLToPath(document.uri));
  const workspaceAnalysis = getWorkspaceAnalysisIndex(
    workspaceDocuments,
    requestId,
    document.uri
  );
  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    documentAnalysisProfiler(requestId, document.uri)
  );
  const parsedReference = findDocumentReference(
    parsedDocument,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  const resolveReferenceDeclaration = (
    reference: ParsedReference
  ): ReturnType<typeof Location.create> | undefined => {
    const declaration = workspaceAnalysis.getDeclaration(
      documentDirectory,
      reference,
      document.uri
    );
    const owner = declaration &&
      workspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      return Location.create(declaration.uri, {
        start: owner.document.positionAt(declaration.reference.range.start),
        end: owner.document.positionAt(declaration.reference.range.end)
      });
    }
    return undefined;
  };
  const resolveTypeDefinition = (
    reference: ParsedReference
  ): ReturnType<typeof Location.create> | undefined =>
    resolveTypeName(reference.name) ??
    resolveReferenceDeclaration(reference);
  const resolveTypeName = (
    typeName: string
  ): ReturnType<typeof Location.create> | undefined => {
    const declaration = workspaceAnalysis.getTypeDeclaration(
      documentDirectory,
      normalizeTypeName(typeName)
    );
    const owner = declaration &&
      workspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      return Location.create(declaration.uri, {
        start: owner.document.positionAt(declaration.reference.range.start),
        end: owner.document.positionAt(declaration.reference.range.end)
      });
    }
    return undefined;
  };
  const declaredTypeBase = findTypeDeclarationBaseAtOffset(
    parsedDocument,
    offset
  );
  const declaredTypeBaseLocation = declaredTypeBase &&
    resolveTypeName(declaredTypeBase.name);
  if (declaredTypeBaseLocation) {
    return declaredTypeBaseLocation;
  }
  if (parsedReference?.kind === 'variable') {
    const isTypePosition = parsedReference.scope !== undefined &&
      parsedDocument.routines
        .filter(routine => routine.range.start === parsedReference.scope)
        .some(routine => {
          const variables = [
            ...routine.parameters,
            ...(routine.returnParameter ? [routine.returnParameter] : []),
            ...routine.localVariables,
            ...routine.calls.flatMap(call => call.localVariables ?? []),
            ...routine.processes.flatMap(process =>
              process.returnVariable ? [process.returnVariable] : []
            )
          ];
          return variables.some(variable =>
            offset >= variable.type.range.start &&
            offset < variable.type.range.end
          );
        });
    if (parsedReference.scope !== undefined) {
      if (!isTypePosition) {
        const declaration = workspaceAnalysis.getDeclaration(
          documentDirectory,
          parsedReference,
          document.uri
        );
        const owner = declaration && workspaceDocuments.get(declaration.uri);
        if (declaration && owner) {
          return Location.create(declaration.uri, {
            start: owner.document.positionAt(declaration.reference.range.start),
            end: owner.document.positionAt(declaration.reference.range.end)
          });
        }
      }
    } else {
      const declaration = workspaceAnalysis.getDeclaration(
        documentDirectory,
        parsedReference,
        document.uri
      );
      const owner = declaration && workspaceDocuments.get(declaration.uri);
      if (declaration && owner) {
        return Location.create(declaration.uri, {
          start: owner.document.positionAt(declaration.reference.range.start),
          end: owner.document.positionAt(declaration.reference.range.end)
        });
      }
    }
    if (isTypePosition) {
      const typeReference = analysis.findReferenceAt(offset, 'type');
      const location = typeReference &&
        resolveTypeDefinition(typeReference);
      if (location) {
        return location;
      }
    }
  }
  if (parsedReference?.kind === 'routine') {
    const declaration = resolveReferenceDeclaration(parsedReference);
    if (declaration) {
      return declaration;
    }
  }
  if (parsedReference?.kind === 'type') {
    const location = resolveTypeDefinition(parsedReference);
    if (location) {
      return location;
    }
  }
  if (parsedReference?.kind === 'field') {
    if (parsedReference.declaration) {
      const matchingType = workspaceAnalysis.getTypeDeclaration(
        documentDirectory,
        normalizeTypeName(parsedReference.name)
      ) !== undefined;
      const typeName = matchingType
        ? parsedReference.name
        : analysis.findTypeDefinitionAt(offset);
      const typeLocation = typeName && resolveTypeName(typeName);
      if (typeLocation) {
        return typeLocation;
      }
    }
    const declaration = resolveReferenceDeclaration(parsedReference);
    if (declaration) {
      return declaration;
    }
  }

  if (parsedReference?.kind === 'routine') {
    return resolveReferenceDeclaration(parsedReference);
  }

  return undefined;
}));

connection.onTypeDefinition(params => profileRequest('type-definition', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }

  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (!await ensureSemanticAtOffset(
    document.uri,
    document.offsetAt(params.position),
    'request',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = workspaceDocumentIndex ??
    initialWorkspaceDocuments;
  const parsedDocument = workspaceDocuments.get(document.uri)?.parsed ??
    parsedDocuments.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }

  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    documentAnalysisProfiler(requestId, document.uri)
  );
  const typeName = analysis.findTypeDefinitionAt(
    document.offsetAt(params.position)
  );
  if (!typeName) {
    return undefined;
  }

  const documentDirectory = dirname(fileURLToPath(document.uri));
  const workspaceAnalysis = getWorkspaceAnalysisIndex(
    workspaceDocuments,
    requestId,
    document.uri
  );
  const normalizedTypeName = normalizeTypeName(typeName);
  const resolvedTypeName = parsedDocument.symbols.lookup(typeName)?.normalizedName;
  const declaration = workspaceAnalysis.getTypeDeclaration(
    documentDirectory,
    normalizedTypeName
  ) ?? (resolvedTypeName && resolvedTypeName !== normalizedTypeName
    ? workspaceAnalysis.getTypeDeclaration(documentDirectory, resolvedTypeName)
    : undefined);
  const owner = declaration && workspaceDocuments.get(declaration.uri);
  if (declaration && owner) {
    return Location.create(declaration.uri, {
      start: owner.document.positionAt(declaration.reference.range.start),
      end: owner.document.positionAt(declaration.reference.range.end)
    });
  }

  return undefined;
}));

connection.onImplementation((params: ImplementationParams) =>
  profileRequest('implementation', async requestId => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
      return undefined;
    }

    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    if (!await ensureSemanticAtOffset(
      document.uri,
      document.offsetAt(params.position),
      'request',
      document
    )) {
      return undefined;
    }
    const currentWorkspaceDocuments = workspaceDocumentIndex ??
      workspaceDocuments;
    const parsedDocument = currentWorkspaceDocuments.get(document.uri)?.parsed;
    if (!parsedDocument) {
      return undefined;
    }
    const reference = findDocumentReference(
      parsedDocument,
      document.offsetAt(params.position),
      requestId,
      document.uri,
      document.getText().length,
      'routine'
    );
    if (!reference) {
      return undefined;
    }

    const directory = dirname(fileURLToPath(document.uri));
    const declarations = getWorkspaceAnalysisIndex(
      currentWorkspaceDocuments,
      requestId,
      document.uri
    ).getRoutineDeclarations(directory, reference);
    const locations = declarations.flatMap(({ uri, declaration }) => {
      const owner = currentWorkspaceDocuments.get(uri);
      if (!owner || declaration.bodyRange.end < declaration.bodyRange.start) {
        return [];
      }
      return [Location.create(uri, {
        start: owner.document.positionAt(declaration.bodyRange.start),
        end: owner.document.positionAt(declaration.bodyRange.end)
      })];
    });
    return locations.length > 0 ? locations : undefined;
  })
);

async function getCurrentDocumentSymbolAnalysis(
  documentUri: string,
  requestId: number
): Promise<{
  document: TextDocument;
  parsedDocument: ParsedDocument;
  parsedCacheHit: boolean;
} | undefined> {
  while (true) {
    const requestedDocument = documents.get(documentUri);
    if (!requestedDocument) {
      return undefined;
    }
    const requestedSource = requestedDocument.getText();
    const requestedVersion = requestedDocument.version;
    if (documentSymbolsUpdatePending || workspaceInvalidationPending) {
      await updateDocumentSymbols();
      continue;
    }

    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      documentUri
    );
    const currentDocument = documents.get(documentUri);
    if (!currentDocument) {
      return undefined;
    }
    if (
      currentDocument.version !== requestedVersion ||
      currentDocument.getText() !== requestedSource
    ) {
      await updateDocumentSymbols(true);
      continue;
    }
    if (documentSymbolsUpdatePending || workspaceInvalidationPending) {
      await updateDocumentSymbols();
      continue;
    }

    const indexedDocument = workspaceDocuments.get(documentUri);
    const indexedAnalysis = sourceAnalysisCache.get(documentUri);
    if (
      !indexedDocument ||
      indexedDocument.document.version !== requestedVersion ||
      indexedDocument.document.getText() !== requestedSource ||
      indexedAnalysis?.source !== requestedSource ||
      indexedAnalysis.parsed !== indexedDocument.parsed
    ) {
      await updateDocumentSymbols(true);
      continue;
    }

    const cachedDocument = parsedDocuments.get(documentUri);
    const parsedCacheHit = cachedDocument === indexedDocument.parsed;
    if (!parsedCacheHit) {
      parsedDocuments.set(documentUri, indexedDocument.parsed);
    }
    return {
      document: currentDocument,
      parsedDocument: indexedDocument.parsed,
      parsedCacheHit
    };
  }
}

connection.onDocumentSymbol(params => profileRequest('document-symbol', async requestId => {
  const documentLookupStartedAt = profileEnabled ? performance.now() : 0;
  const documentUri = params.textDocument.uri;
  const document = documents.get(documentUri);
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'document-lookup',
    documentLookupStartedAt,
    { documentFound: Boolean(document) }
  );
  if (!document) {
    if (profileEnabled) {
      logProfile({
        event: 'document-symbol-result',
        requestId,
        documentUri: params.textDocument.uri,
        documentFound: false,
        parsedDocumentFound: false,
        symbols: 0
      });
    }
    return undefined;
  }
  const parsedLookupStartedAt = profileEnabled ? performance.now() : 0;
  const documentAnalysis = await getCurrentDocumentSymbolAnalysis(
    documentUri,
    requestId
  );
  const currentDocument = documentAnalysis?.document;
  const parsedDocument = documentAnalysis?.parsedDocument;
  const documentSource = profileEnabled
    ? currentDocument?.getText()
    : undefined;
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'parsed-analysis-and-context-catalog',
    parsedLookupStartedAt,
    {
      parsedCacheHit: documentAnalysis?.parsedCacheHit ?? false,
      parsedDocumentFound: Boolean(parsedDocument),
      sourceCodeUnits: documentSource?.length ?? 0,
      sourceBytes: documentSource === undefined
        ? 0
        : Buffer.byteLength(documentSource, 'utf8'),
      declarations: parsedDocument?.declarations.length ?? 0,
      globalVariables: parsedDocument?.globalVariables.length ?? 0,
      routines: parsedDocument?.routines.length ?? 0,
      symbols: parsedDocument?.symbols.entries.length ?? 0
    }
  );
  const symbolConstructionStartedAt = profileEnabled ? performance.now() : 0;
  const symbols = parsedDocument && currentDocument
    ? createDocumentSymbols(parsedDocument, currentDocument, requestId)
    : undefined;
  if (profileEnabled) {
    logProfile({
      event: 'document-symbol-result',
      requestId,
      documentUri,
      documentFound: true,
      parsedDocumentFound: Boolean(parsedDocument),
      symbols: symbols?.length ?? 0
    });
  }
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'handler-return',
    symbolConstructionStartedAt,
    { symbols: symbols?.length ?? 0 }
  );
  return symbols;
}, params.textDocument.uri));

connection.onWorkspaceSymbol(params => profileRequest('workspace-symbol', async () => {
  const workspaceDocuments = await getWorkspaceDocuments();
  const query = normalizeTypeName(params.query);
  const results: SymbolInformation[] = [];

  for (const { document, parsed } of workspaceDocuments.values()) {
    const visit = (symbol: DocumentSymbol, containerName?: string): void => {
      if (!query || normalizeTypeName(symbol.name).includes(query)) {
        results.push(SymbolInformation.create(
          symbol.name,
          symbol.kind,
          symbol.range,
          document.uri,
          containerName
        ));
      }
      const childContainer = containerName
        ? `${containerName}.${symbol.name}`
        : symbol.name;
      for (const child of symbol.children ?? []) {
        visit(child, childContainer);
      }
    };

    for (const symbol of createDocumentSymbols(parsed, document)) {
      visit(symbol);
    }
  }

  return results;
}));

connection.onReferences(params => profileRequest('references', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'request',
    document
  )) {
    return undefined;
  }
  let workspaceDocuments = workspaceDocumentIndex ??
    initialWorkspaceDocuments;
  const parsedDocument = document &&
    (workspaceDocuments.get(document.uri)?.parsed ?? parsedDocuments.get(document.uri));
  if (!parsedDocument) {
    return undefined;
  }
  const target = findDocumentReference(
    parsedDocument,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!target) {
    return undefined;
  }

  const directory = dirname(fileURLToPath(document.uri));
  const analysisRevision = workspaceRevision;
  if (target.scope !== undefined) {
    await resolveAllSemanticForRoutine(
      document.uri,
      target.scope
    );
  } else {
    await resolveAllSemanticInDirectory(directory);
  }
  if (!isCurrentDocumentContent(document)) {
    return undefined;
  }
  workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (workspaceRevision !== analysisRevision) {
    return undefined;
  }
  const results: ReturnType<typeof Location.create>[] = [];
  const seen = new Set<string>();
  for (const { uri, reference } of getWorkspaceAnalysisIndex(
    workspaceDocuments,
    requestId,
    document.uri
  ).getReferences(directory, target, document.uri)) {
    const candidate = workspaceDocuments.get(uri);
    if (!candidate || target.scope !== undefined && uri !== document.uri) {
      continue;
    }
    if (!params.context.includeDeclaration && reference.declaration) {
      continue;
    }
    const locationKey = `${uri}:${reference.range.start}:${reference.range.end}`;
    if (seen.has(locationKey)) {
      continue;
    }
    seen.add(locationKey);
    results.push(Location.create(uri, {
      start: candidate.document.positionAt(reference.range.start),
      end: candidate.document.positionAt(reference.range.end)
    }));
  }
  return results;
}));

connection.onPrepareRename(params => profileRequest('prepare-rename', async requestId => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'request',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = workspaceDocumentIndex ??
    initialWorkspaceDocuments;
  const parsed = workspaceDocuments.get(document.uri)?.parsed ??
    parsedDocuments.get(document.uri);
  if (!parsed) {
    return undefined;
  }
  const reference = findDocumentReference(
    parsed,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!reference) {
    return undefined;
  }
  return {
    range: {
      start: document.positionAt(reference.range.start),
      end: document.positionAt(reference.range.end)
    },
    placeholder: reference.name
  };
}));

connection.onRenameRequest(params => profileRequest('rename', async (requestId): Promise<WorkspaceEdit | undefined> => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'request',
    document
  )) {
    return undefined;
  }
  let workspaceDocuments = workspaceDocumentIndex ??
    initialWorkspaceDocuments;
  const parsed = workspaceDocuments.get(document.uri)?.parsed ??
    parsedDocuments.get(document.uri);
  const newName = params.newName.trim();
  if (!parsed || !newName) {
    return undefined;
  }
  const target = findDocumentReference(
    parsed,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!target) {
    return undefined;
  }

  const directory = dirname(fileURLToPath(document.uri));
  const analysisRevision = workspaceRevision;
  if (target.scope !== undefined) {
    await resolveAllSemanticForRoutine(
      document.uri,
      target.scope
    );
  } else {
    await resolveAllSemanticInDirectory(directory);
  }
  if (!isCurrentDocumentContent(document)) {
    return undefined;
  }
  workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (workspaceRevision !== analysisRevision) {
    return undefined;
  }
  const changes: NonNullable<WorkspaceEdit['changes']> = {};
  const seen = new Set<string>();
  for (const { uri, reference } of getWorkspaceAnalysisIndex(
    workspaceDocuments,
    requestId,
    document.uri
  ).getReferences(directory, target, document.uri)) {
    const candidate = workspaceDocuments.get(uri);
    if (!candidate || target.scope !== undefined && uri !== document.uri) {
      continue;
    }
    const locationKey = `${uri}:${reference.range.start}:${reference.range.end}`;
    if (seen.has(locationKey)) {
      continue;
    }
    seen.add(locationKey);
    (changes[uri] ??= []).push(TextEdit.replace({
      start: candidate.document.positionAt(reference.range.start),
      end: candidate.document.positionAt(reference.range.end)
    }, newName));
  }

  return Object.keys(changes).length > 0 ? { changes } : undefined;
}));

function createDocumentSymbols(
  parsed: ParsedDocument,
  document: TextDocument,
  requestId = 0
): DocumentSymbol[] {
  const documentUri = document.uri;
  const cacheLookupStartedAt = profileEnabled ? performance.now() : 0;
  const cachedSymbols = documentSymbolsCache.get(parsed);
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'symbol-cache-lookup',
    cacheLookupStartedAt,
    { cacheHit: Boolean(cachedSymbols) }
  );
  if (cachedSymbols) {
    return cachedSymbols;
  }

  const { symbols, metrics } = buildDocumentSymbols(
    parsed,
    document,
    profileEnabled
  );
  if (profileEnabled) {
    logDocumentSymbolStage(
      requestId,
      documentUri,
      'construct-sort-and-cache-symbols',
      cacheLookupStartedAt,
      { cacheHit: false, ...metrics }
    );
  }
  documentSymbolsCache.set(parsed, symbols);
  return symbols;
}

async function getWorkspaceDocuments(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>
> {
  const validationStartedAt = profileEnabled ? performance.now() : 0;
  const cachedIndex = workspaceDocumentIndex;
  if (cachedIndex) {
    const snapshot = workspaceDirectorySnapshots;
    const directories = [...snapshot.entries()];
    const [changedDirectory, changedOpenSource] = await Promise.all([
      Promise.all(directories.map(async ([directory, stamp]) => {
      const current = await stat(directory);
      return current.mtimeMs !== stamp.modificationTime ||
        current.ctimeMs !== stamp.changeTime;
      })).then(changes => changes.some(Boolean)),
      Promise.resolve(hasOpenDocumentSourceChanges())
    ]);
    if (
      !changedDirectory &&
      !changedOpenSource &&
      workspaceDocumentIndex === cachedIndex
    ) {
      logDocumentSymbolStage(
        requestId,
        requestDocumentUri,
        'workspace-cache-validation',
        validationStartedAt,
        {
          cacheHit: true,
          directoriesChecked: directories.length,
          openDocumentSourceChanged: changedOpenSource,
          indexedDocuments: cachedIndex.size
        }
      );
      return cachedIndex;
    }
    if (workspaceDocumentIndex === cachedIndex) {
      invalidateWorkspaceDocuments();
    }
  } else {
    logDocumentSymbolStage(
      requestId,
      requestDocumentUri,
      'workspace-cache-validation',
      validationStartedAt,
      { cacheHit: false, directoriesChecked: 0, indexedDocuments: 0 }
    );
  }
  return refreshWorkspaceDocuments(requestId, requestDocumentUri);
}

async function refreshWorkspaceDocuments(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>
> {
  if (workspaceDocumentIndex) {
    return workspaceDocumentIndex;
  }
  if (workspaceRefreshPromise) {
    logDocumentSymbolStage(
      requestId,
      requestDocumentUri,
      'workspace-refresh-shared-promise',
      profileEnabled ? performance.now() : 0,
      { sharedPromise: true }
    );
    return workspaceRefreshPromise;
  }

  const refreshPromise = buildWorkspaceDocumentIndex(
    requestId,
    requestDocumentUri
  );
  workspaceRefreshPromise = refreshPromise;
  try {
    return await refreshPromise;
  } finally {
    if (workspaceRefreshPromise === refreshPromise) {
      workspaceRefreshPromise = undefined;
    }
  }
}

function getWorkspacePathKey(filePath: string): string {
  const absolutePath = resolve(filePath);
  return process.platform === 'win32'
    ? absolutePath.toLowerCase()
    : absolutePath;
}

function getWorkspaceCatalogKey(
  entries: {
    entry: { uri: string; source: string };
    parsed: ParsedDocument;
  }[]
): string {
  let hash = 2166136261;
  const updateHash = (value: string): void => {
    for (let index = 0; index < value.length; index++) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
  };
  for (const { entry, parsed } of entries) {
    updateHash(entry.uri);
    for (const region of parsed.regions) {
      if (region.kind === 'routine') {
        continue;
      }
      updateHash(
        `${region.kind}:${region.name}:${region.range.start}:${region.range.end}:${region.fingerprint}`
      );
    }
    for (const routine of parsed.routines) {
      updateHash(
        `${routine.name.normalizedName}:${routine.range.start}:${routine.bodyRange.start}:`
      );
      updateHash(entry.source.slice(
        routine.range.start,
        routine.bodyRange.start
      ));
    }
  }
  return `catalog:${(hash >>> 0).toString(16)}`;
}

async function buildWorkspaceDocumentIndex(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: TextDocument; parsed: ParsedDocument }>
> {
  while (true) {
    const revision = workspaceRevision;
    const startedAt = profileEnabled ? performance.now() : 0;
    const discoveryStartedAt = profileEnabled ? performance.now() : 0;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      message: 'Iniciando a atualização do catálogo do workspace.'
    });
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      message: 'Iniciando a descoberta dos documentos do workspace.'
    });
    const sourceDocuments = new Map<string, {
      document: TextDocument;
      directory: string;
    }>();
    const sourceUrisByPath = new Map<string, string>();
    const sourceByteLengths = new Map<string, number>();
    const directories = new Map<string, string>();
    const addDirectory = (directory: string): void => {
      const key = getWorkspacePathKey(directory);
      if (!directories.has(key)) {
        directories.set(key, directory);
      }
    };
    for (const document of documents.all()) {
      const filePath = fileURLToPath(document.uri);
      const directory = dirname(filePath);
      addDirectory(directory);
      sourceDocuments.set(document.uri, { document, directory });
      sourceUrisByPath.set(getWorkspacePathKey(filePath), document.uri);
    }

    const folders = await connection.workspace.getWorkspaceFolders();
    const workspaceFolders = folders?.length
      ? folders
      : startupWorkspaceFolders;
    for (const folder of workspaceFolders) {
      addDirectory(fileURLToPath(folder.uri));
    }

    const directorySnapshots = new Map<string, {
      modificationTime: number;
      changeTime: number;
    }>();
    for (const directory of directories.values()) {
      const directoryStats = await stat(directory);
      directorySnapshots.set(directory, {
        modificationTime: directoryStats.mtimeMs,
        changeTime: directoryStats.ctimeMs
      });
      const entries = await readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || extname(entry.name).toLocaleLowerCase() !== '.pop') {
          continue;
        }

        const filePath = join(directory, entry.name);
        const pathKey = getWorkspacePathKey(filePath);
        const uri = pathToFileURL(filePath).toString();
        const existingUri = sourceUrisByPath.get(pathKey);
        if (existingUri) {
          const contentBytes = await readFile(filePath);
          sourceByteLengths.set(existingUri, contentBytes.byteLength);
          const decoded = decodePopSource(
            contentBytes,
            windows1252EncodedFiles.has(existingUri)
          );
          if (decoded.requiresWindows1252Conversion) {
            promptForWindows1252Conversion(existingUri);
          }
          continue;
        }
        const contentBytes = await readFile(filePath);
        sourceByteLengths.set(uri, contentBytes.byteLength);
        const decoded = decodePopSource(
          contentBytes,
          windows1252EncodedFiles.has(uri)
        );
        if (decoded.requiresWindows1252Conversion) {
          promptForWindows1252Conversion(uri);
        }
        sourceDocuments.set(uri, {
          document: TextDocument.create(
            uri,
            'pop',
            0,
            decoded.source
          ),
          directory
        });
        sourceUrisByPath.set(pathKey, uri);
      }
    }
    const sourceDiscoveryMs = profileEnabled
      ? performance.now() - discoveryStartedAt
      : 0;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      durationMs: sourceDiscoveryMs,
      message: `Finalizada a descoberta dos documentos do workspace. Esta etapa levou ${sourceDiscoveryMs.toFixed(2)
        } ms.`
    });

    const parseTotals = {
      lexicalMs: 0,
      syntaxMs: 0,
      symbolCatalogMs: 0,
      dependencyResolutionMs: 0,
      typeResolutionMs: 0,
      globalVariableResolutionMs: 0,
      routineResolutionMs: 0,
      routineVerificationMs: 0,
      incrementalVerificationMs: 0,
      reusedDeclarationCount: 0,
      reusedSemanticRegionCount: 0,
      tokenCount: 0,
      totalMs: 0
    };
    const collectParseMetrics = profileEnabled
      ? (metrics: ParsePerformanceMetrics): void => {
        parseTotals.lexicalMs += metrics.lexicalMs;
        parseTotals.syntaxMs += metrics.syntaxMs;
        parseTotals.symbolCatalogMs += metrics.symbolCatalogMs;
        parseTotals.dependencyResolutionMs += metrics.dependencyResolutionMs;
        parseTotals.typeResolutionMs += metrics.typeResolutionMs;
        parseTotals.globalVariableResolutionMs += metrics.globalVariableResolutionMs;
        parseTotals.routineResolutionMs += metrics.routineResolutionMs;
        parseTotals.routineVerificationMs +=
          metrics.routineVerificationMs ?? 0;
        parseTotals.incrementalVerificationMs +=
          metrics.incrementalVerificationMs ?? 0;
        parseTotals.reusedDeclarationCount += metrics.reusedDeclarationCount;
        parseTotals.reusedSemanticRegionCount +=
          metrics.reusedSemanticRegionCount ?? 0;
        parseTotals.tokenCount += metrics.tokenCount;
        parseTotals.totalMs += metrics.totalMs;
      }
      : undefined;
    const collectDocumentParseMetrics = (
      uri: string,
      source: string,
      pass: 'base' | 'contextual'
    ) => profileEnabled
        ? (metrics: ParsePerformanceMetrics): void => {
          collectParseMetrics?.(metrics);
          const { phases, ...parseMetrics } = metrics;
          logProfile({
            event: 'document-parse',
            requestId,
            requestDocumentUri,
            documentUri: uri,
            pass,
            ...parseMetrics,
            sourceCodeUnits: source.length,
            sourceBytes: sourceByteLengths.get(uri) ??
              Buffer.byteLength(source, 'utf8')
          });
          for (const phase of phases) {
            logProfile({
              event: 'parse-phase',
              requestId,
              requestDocumentUri,
              documentUri: uri,
              pass,
              ...phase
            });
            if (phase.durationMs >= slowProfileThresholdMs) {
              logProfile({
                event: 'slow-operation',
                requestId,
                stage: phase.name,
                documentUri: uri,
                pass,
                startTimeMs: phase.startTimeMs,
                endTimeMs: phase.endTimeMs,
                elapsedMs: phase.durationMs,
                statementsVisited: metrics.routineStatementsVisited,
                nameMatchSearches: metrics.routineNameMatchSearches,
                nameSpanChecks: metrics.routineNameSpanChecks,
                nameCandidateChecks: metrics.routineNameCandidateChecks,
                heapUsedBeforeBytes: metrics.heapUsedBeforeBytes,
                heapUsedAfterBytes: metrics.heapUsedAfterBytes,
                rssBeforeBytes: metrics.rssBeforeBytes,
                rssAfterBytes: metrics.rssAfterBytes
              });
            }
          }
        }
        : undefined;
    let sourceCacheHits = 0;
    let sourceChanges = 0;
    const groups = new Map<string, {
      uri: string;
      document: TextDocument;
      source: string;
      analysis: SourceAnalysisCacheEntry;
    }[]>();
    const activeUris = new Set<string>();

    for (const [uri, { document, directory }] of sourceDocuments) {
      const source = document.getText();
      activeUris.add(uri);
      let analysis = sourceAnalysisCache.get(uri);
      const previousAnalysis = analysis;
      if (analysis && analysis.source === source) {
        analysis.version = document.version;
        if (analysis.semantics) {
          analysis.semantics.version = document.version;
        }
        sourceCacheHits++;
      } else {
        sourceChanges++;
        analysis = {
          source,
          version: document.version,
          revision: ++nextSourceRevision,
          previousSemantics: previousAnalysis?.semantics
        };
        sourceAnalysisCache.set(uri, analysis);
      }

      const groupKey = getWorkspacePathKey(directory);
      const group = groups.get(groupKey) ?? [];
      group.push({ uri, document, source, analysis });
      groups.set(groupKey, group);
    }

    for (const uri of sourceAnalysisCache.keys()) {
      if (!activeUris.has(uri)) {
        sourceAnalysisCache.delete(uri);
      }
    }

    const result = new Map<string, { document: TextDocument; parsed: ParsedDocument }>();
    let baseParseCount = 0;
    let baseParseCacheHits = 0;
    let contextualParseCount = 0;
    let contextualCacheHits = 0;
    const selectiveContextCacheHits = 0;
    let catalogAssemblyMs = 0;
    for (const group of groups.values()) {
      const baseParses = group.map(entry => {
        let parsed = entry.analysis.baseParsed;
        if (parsed) {
          baseParseCacheHits++;
        } else {
          const previousIndex = previousWorkspaceDocumentIndex;
          const previousDocument = previousIndex?.get(entry.uri);
          const previousSource = previousIndex
            ? workspaceDocumentSources.get(previousIndex)?.get(entry.uri)
            : undefined;
          parsed = parseTypeDeclarations(
            entry.source,
            undefined,
            collectDocumentParseMetrics(entry.uri, entry.source, 'base'),
            {
              ...(previousDocument && previousSource !== undefined
                ? {
                  reusableDeclarationRegions: {
                    source: previousSource,
                    parsed: previousDocument.parsed
                  }
                }
                : {}),
              onProgress: documentParseProgress(
                requestId,
                requestDocumentUri,
                entry.uri,
                'base'
              ),
              resolveRoutineCalls: false,
              resolveRoutineParameterTypes: false
            }
          );
          entry.analysis.baseParsed = parsed;
          baseParseCount++;
        }
        return { entry, parsed };
      });
      const catalogKey = getWorkspaceCatalogKey(baseParses);
      if (group.every(entry =>
        entry.analysis.catalogKey === catalogKey && entry.analysis.parsed
      )) {
        contextualCacheHits += group.length;
        for (const entry of group) {
          const parsed = entry.analysis.parsed;
          if (!parsed) {
            throw new Error('A reusable workspace catalog entry is missing its parsed document.');
          }
          result.set(entry.uri, {
            document: entry.document,
            parsed
          });
        }
        continue;
      }

      // Local declarations are prepended by the parser, so their precedence is unchanged.
      const catalogStartedAt = profileEnabled ? performance.now() : 0;
      const catalog: ParserSymbolCatalog = {
        declarations: baseParses.flatMap(entry => entry.parsed.declarations),
        globalVariables: baseParses.flatMap(entry => entry.parsed.globalVariables),
        routines: baseParses.flatMap(entry => entry.parsed.routines)
      };
      if (profileEnabled) {
        catalogAssemblyMs += performance.now() - catalogStartedAt;
      }
      const directory = dirname(fileURLToPath(group[0].uri));
      if (profileEnabled) {
        getSelectiveContextReuseUris(
          directory,
          baseParses.map(({ entry, parsed }) => ({
            uri: entry.uri,
            document: entry.document,
            source: entry.source,
            analysis: entry.analysis,
            parsed
          })),
          previousWorkspaceDocumentIndex,
          previousWorkspaceDocumentIndex
            ? workspaceDocumentSources.get(previousWorkspaceDocumentIndex)
            : undefined,
          requestId,
          requestDocumentUri
        );
      }
      const reusableSemanticSnapshots =
        incrementalDeclarationResolutionEnabled
          ? getReusableSemanticRegionSnapshots(
            directory,
            baseParses.map(({ entry, parsed }) => ({
              uri: entry.uri,
              source: entry.source,
              parsed
            })),
            previousWorkspaceDocumentIndex,
            previousWorkspaceDocumentIndex
              ? workspaceDocumentSources.get(previousWorkspaceDocumentIndex)
              : undefined
          )
          : new Map<string, {
            source: string;
            parsed: ParsedDocument;
            regionKeys: ReadonlySet<string>;
          }>();
      for (const { entry } of baseParses) {
        if (
          entry.analysis.catalogKey === catalogKey &&
          entry.analysis.parsed
        ) {
          contextualCacheHits++;
          result.set(entry.uri, {
            document: entry.document,
            parsed: entry.analysis.parsed
          });
          continue;
        }
        contextualParseCount++;
        const localRoutineDeclarations = new Set(
          entry.analysis.baseParsed?.routines ?? []
        );
        const contextualCatalog: ParserSymbolCatalog = {
          ...catalog,
          routines: catalog.routines.filter(routine =>
            !localRoutineDeclarations.has(routine)
          )
        };
        const parsed = parseTypeDeclarations(
          entry.source,
          contextualCatalog,
          collectDocumentParseMetrics(entry.uri, entry.source, 'contextual'),
          {
            reusableSemanticRegions: incrementalDeclarationResolutionEnabled
              ? reusableSemanticSnapshots.get(entry.uri)
              : undefined,
            verifyIncrementalRoutineResolution:
              verifyIncrementalDeclarationResolution,
            onIncrementalVerification: verifyIncrementalDeclarationResolution
              ? matched => {
                if (!matched) {
                  connection.console.warn(
                    `Incremental declaration verification failed for ${entry.uri}.`
                  );
                }
              }
              : undefined,
            onProgress: documentParseProgress(
              requestId,
              requestDocumentUri,
              entry.uri,
              'contextual'
            ),
            resolveRoutineCalls: false
          }
        );
        entry.analysis.parsed = parsed;
        entry.analysis.semantics = undefined;
        entry.analysis.catalogKey = catalogKey;
        result.set(entry.uri, { document: entry.document, parsed });
      }
      const groupParsed = baseParses.map(({ entry }) => {
        const parsed = entry.analysis.parsed;
        if (!parsed) {
          throw new Error(
            `Contextual parse is missing for ${entry.uri}.`
          );
        }
        return parsed;
      });
      const globalVariables = groupParsed.flatMap(
        parsed => parsed.globalVariables
      );
      const globalVariableSymbols = new GlobalVariableSymbolTable(
        globalVariables
      );
      for (const { entry } of baseParses) {
        const parsed = entry.analysis.parsed;
        if (!parsed) {
          throw new Error(
            `Contextual parse is missing for ${entry.uri}.`
          );
        }
        if (!entry.analysis.semantics) {
          const localRoutineDeclarations = new Set(
            entry.analysis.baseParsed?.routines ?? []
          );
          const semantics = createLazyDocumentSemantics(
            entry.uri,
            entry.analysis,
            () => [
              ...parsed.routines,
              ...createWorkspaceRoutineCandidates(
                catalog.routines.filter(routine =>
                  !localRoutineDeclarations.has(routine)
                ),
                parsed.symbols,
                globalVariables
              )
            ],
            globalVariables,
            globalVariableSymbols
          );
          if (entry.analysis.previousSemantics) {
            reuseResolvedSemanticPrefix(
              entry.analysis,
              semantics,
              entry.analysis.previousSemantics
            );
          }
          entry.analysis.semantics = semantics;
          entry.analysis.previousSemantics = undefined;
        }
        result.set(entry.uri, { document: entry.document, parsed });
      }
    }

    if (profileEnabled) {
      const endTimeMs = performance.now();
      logProfile({
        event: 'workspace-refresh',
        requestId,
        requestDocumentUri,
        accepted: revision === workspaceRevision,
        startTimeMs: startedAt,
        endTimeMs,
        refreshMs: endTimeMs - startedAt,
        sourceDiscoveryMs,
        catalogAssemblyMs,
        documents: result.size,
        sourceCodeUnits: [...sourceDocuments.values()].reduce(
          (total, entry) => total + entry.document.getText().length,
          0
        ),
        sourceBytes: [...sourceByteLengths.values()].reduce(
          (total, length) => total + length,
          0
        ),
        sourceChanges,
        sourceCacheHits,
        baseParseCount,
        baseParseCacheHits,
        contextualParseCount,
        contextualCacheHits,
        selectiveContextCacheHits,
        declarations: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.declarations.length,
          0
        ),
        globalVariables: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.globalVariables.length,
          0
        ),
        routines: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.routines.length,
          0
        ),
        symbols: [...result.values()].reduce(
          (total, entry) => total +
            entry.parsed.symbols.entries.length +
            entry.parsed.globalVariableSymbols.entries.length +
            entry.parsed.routineSymbols.entries.length,
          0
        ),
        ...parseTotals
      });
      logProfile({
        event: 'stage-progress',
        requestId,
        requestDocumentUri,
        durationMs: endTimeMs - startedAt,
        message: `Finalizada a atualização do catálogo do workspace. Esta etapa levou ${(endTimeMs - startedAt).toFixed(2)
          } ms.`
      });
    }
    if (revision !== workspaceRevision) {
      continue;
    }
    workspaceDocumentIndex = result;
    workspaceDocumentSources.set(
      result,
      new Map(
        [...result].map(([uri, entry]) => [uri, entry.document.getText()])
      )
    );
    previousWorkspaceDocumentIndex = undefined;
    workspaceDirectorySnapshots = directorySnapshots;
    return result;
  }
}

function findSemanticStatementIndex(
  routine: LazySemanticRoutine,
  offset: number
): number {
  const containing = routine.statements.findIndex(statement =>
    offset >= statement.workItem.range.start &&
    offset <= statement.workItem.range.end
  );
  if (containing !== -1) {
    return containing;
  }
  let preceding = -1;
  for (let index = 0; index < routine.statements.length; index++) {
    if (routine.statements[index].workItem.range.end > offset) {
      return preceding === -1 ? index : preceding;
    }
    preceding = index;
  }
  return preceding;
}

function isSemanticStatementCurrent(
  statement: LazySemanticStatement
): boolean {
  const analysis = sourceAnalysisCache.get(statement.uri);
  const document = documents.get(statement.uri);
  return analysis === statement.sourceAnalysis &&
    analysis.semantics?.revision === analysis.revision &&
    analysis.semantics.routines.includes(statement.routineState) &&
    (!document || document.getText() === analysis.source);
}

function enqueueSemanticStatement(
  statement: LazySemanticStatement,
  priority: SemanticPriority
): Promise<void> {
  if (statement.status === 'resolved') {
    return Promise.resolve();
  }
  if (statement.status === 'invalid') {
    return Promise.reject(
      new Error(`Semantic work is stale for ${statement.uri}.`)
    );
  }
  const priorityValue = semanticPriorityValue[priority];
  if (statement.status === 'queued') {
    statement.priority = priorityValue < semanticPriorityValue[statement.priority]
      ? priority
      : statement.priority;
    const queued = semanticQueue.find(entry =>
      entry.statement === statement
    );
    if (queued) {
      queued.priority = Math.min(queued.priority, priorityValue);
      semanticQueueDirty = true;
    }
    return statement.promise!;
  }
  if (statement.status === 'processing') {
    return statement.promise!;
  }

  statement.status = 'queued';
  statement.priority = priority;
  statement.promise = new Promise<void>((resolve, reject) => {
    statement.resolve = resolve;
    statement.reject = reject;
  });
  semanticQueue.push({
    statement,
    priority: priorityValue,
    sequence: semanticQueueSequence++
  });
  semanticQueueDirty = true;
  pumpSemanticQueue();
  return statement.promise;
}

function pumpSemanticQueue(): void {
  if (semanticQueueRunning) {
    return;
  }
  semanticQueueRunning = true;
  void (async () => {
    let processedSinceYield = 0;
    let firstItem = true;
    while (semanticQueue.length > 0) {
      if (firstItem || processedSinceYield >= 16) {
        await new Promise<void>(resolveNext => setImmediate(resolveNext));
        firstItem = false;
        processedSinceYield = 0;
      }
      if (semanticQueueDirty) {
        semanticQueue.sort((first, second) =>
          second.priority - first.priority ||
          second.sequence - first.sequence
        );
        semanticQueueDirty = false;
      }
      const queued = semanticQueue.pop();
      if (!queued) {
        continue;
      }
      processedSinceYield++;
      const statement = queued.statement;
      if (statement.status !== 'queued') {
        continue;
      }
      const previousStatement =
        statement.routineState.statements[statement.index - 1];
      if (previousStatement && previousStatement.status !== 'resolved') {
        if (previousStatement.status === 'invalid') {
          statement.status = 'invalid';
          statement.reject?.(
            new Error(`A semantic dependency is stale for ${statement.uri}.`)
          );
          continue;
        }
        void enqueueSemanticStatement(
          previousStatement,
          statement.priority
        ).catch(error => connection.console.error(
          `Could not schedule a semantic dependency for ${statement.uri}: ${
            error instanceof Error ? error.message : String(error)
          }`
        ));
        semanticQueue.push({
          statement,
          priority: semanticPriorityValue[statement.priority],
          sequence: semanticQueueSequence++
        });
        semanticQueueDirty = true;
        continue;
      }
      if (!isSemanticStatementCurrent(statement)) {
        statement.status = 'invalid';
        statement.resolve?.();
        continue;
      }

      statement.status = 'processing';
      const startedAt = profileEnabled ? performance.now() : 0;
      try {
        const analysis = statement.sourceAnalysis;
        const parsed = analysis.parsed;
        const semantics = analysis.semantics;
        if (!parsed || !semantics) {
          throw new Error(
            `Semantic work state is missing for ${statement.uri}.`
          );
        }
        const result = resolveRoutineStatementWorkItem(
          parsed.parserSource,
          statement.routineState.declaration,
          statement.workItem,
          semantics.routineCandidates ??=
            semantics.createRoutineCandidates(),
          semantics.globalVariables,
          parsed.symbols,
          statement.routineState.state,
          statement.index === statement.routineState.statements.length - 1,
          true,
          semantics.globalVariableSymbols
        );
        statement.routineState.state = result.state;
        statement.stateAfter = result.state;
        statement.diagnostics = result.diagnostics;
        parsed.diagnostics.push(...result.diagnostics);
        statement.status = 'resolved';
        semantics.unresolvedStatements--;
        invalidateParsedDocumentReferences(parsed);
        invalidateDocumentAnalysis(parsed);
        documentSymbolsCache.delete(parsed);
        if (parsedDocuments.has(statement.uri)) {
          parsedDocuments.set(statement.uri, parsed);
        }
        if (workspaceDocumentIndex) {
          const previousIndex = workspaceDocumentIndex;
          const nextIndex = new Map(previousIndex);
          workspaceDocumentIndex = nextIndex;
          const sourceSnapshot = workspaceDocumentSources.get(previousIndex);
          workspaceDocumentSources.set(nextIndex, sourceSnapshot ?? new Map(
            [...nextIndex].map(([uri, entry]) => [
              uri,
              entry.document.getText()
            ])
          ));
        }
        if (
          result.diagnostics.length > 0 ||
          semantics.unresolvedStatements === 0
        ) {
          publishLazyDiagnostics(statement.uri);
        }
        if (profileEnabled) {
          logProfile({
            event: 'semantic-statement-resolution',
            documentUri: statement.uri,
            routineStart: statement.routineState.declaration.range.start,
            statementStart: statement.workItem.range.start,
            statementEnd: statement.workItem.range.end,
            priority: semanticPriorityValue[statement.priority],
            elapsedMs: performance.now() - startedAt,
            diagnostics: result.diagnostics.length,
            pendingStatements: semantics.unresolvedStatements
          });
        }
        statement.resolve?.();
      } catch (error) {
        statement.status = 'invalid';
        statement.reject?.(error);
        throw error;
      }
    }
  })().catch(error => {
    connection.console.error(
      `Semantic queue failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }).finally(() => {
    semanticQueueRunning = false;
    if (semanticQueue.length > 0) {
      pumpSemanticQueue();
    }
  });
}

async function ensureSemanticAtOffset(
  uri: string,
  offset: number,
  priority: SemanticPriority = 'request',
  requestedDocument = documents.get(uri)
): Promise<boolean> {
  const requestedVersion = requestedDocument?.version;
  const requestedSource = requestedDocument?.getText();
  const isCurrentRequest = (): boolean => {
    if (!requestedDocument) {
      return true;
    }
    const currentDocument = documents.get(uri);
    return currentDocument !== undefined &&
      currentDocument.version === requestedVersion &&
      currentDocument.getText() === requestedSource;
  };
  const entry = sourceAnalysisCache.get(uri);
  const semantics = entry?.semantics;
  const requestedWorkspaceRevision = workspaceRevision;
  if (!entry || !semantics) {
    return isCurrentRequest();
  }
  const routine = semantics.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return isCurrentRequest() && sourceAnalysisCache.get(uri) === entry;
  }
  const targetIndex = findSemanticStatementIndex(routine, offset);
  if (targetIndex < 0) {
    return isCurrentRequest() && sourceAnalysisCache.get(uri) === entry;
  }
  await Promise.all(routine.statements
    .slice(0, targetIndex + 1)
    .map(statement => enqueueSemanticStatement(statement, priority)));
  await getWorkspaceDocuments(0, uri);
  return isCurrentRequest() &&
    sourceAnalysisCache.get(uri) === entry &&
    workspaceRevision === requestedWorkspaceRevision;
}

function enqueueSemanticAtOffset(
  uri: string,
  offset: number,
  priority: SemanticPriority
): void {
  const semantics = sourceAnalysisCache.get(uri)?.semantics;
  const routine = semantics?.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return;
  }
  const index = findSemanticStatementIndex(routine, offset);
  if (index >= 0) {
    void enqueueSemanticStatement(
      routine.statements[index],
      priority
    ).catch(error => connection.console.error(
      `Could not resolve a queued statement in ${uri}: ${
        error instanceof Error ? error.message : String(error)
      }`
    ));
  }
}

function enqueueSemanticNeighborhood(
  uri: string,
  offset: number,
  radius: number
): void {
  const semantics = sourceAnalysisCache.get(uri)?.semantics;
  const routine = semantics?.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return;
  }
  const index = findSemanticStatementIndex(routine, offset);
  if (index < 0) {
    return;
  }
  for (
    let target = Math.max(0, index - radius);
    target <= Math.min(routine.statements.length - 1, index + radius);
    target++
  ) {
    enqueueSemanticAtOffset(
      uri,
      routine.statements[target].workItem.range.start,
      target === index ? 'cursor' : 'nearby'
    );
  }
}

function enqueueSemanticRange(
  uri: string,
  start: number,
  end: number
): void {
  const semantics = sourceAnalysisCache.get(uri)?.semantics;
  for (const routine of semantics?.routines ?? []) {
    for (const statement of routine.statements) {
      if (
        statement.workItem.range.end >= start &&
        statement.workItem.range.start <= end
      ) {
        enqueueSemanticAtOffset(
          uri,
          statement.workItem.range.start,
          'visible'
        );
      }
    }
  }
}

async function resolveAllSemanticForRoutine(
  uri: string,
  routineStart: number,
  priority: SemanticPriority = 'request'
): Promise<void> {
  const routine = sourceAnalysisCache.get(uri)?.semantics?.routines.find(
    candidate => candidate.declaration.range.start === routineStart
  );
  if (routine) {
    await Promise.all(routine.statements.map(statement =>
      enqueueSemanticStatement(statement, priority)
    ));
  }
}

async function resolveAllSemanticInDocument(
  uri: string,
  priority: SemanticPriority = 'request'
): Promise<void> {
  const statements = sourceAnalysisCache.get(uri)?.semantics?.routines
    .flatMap(routine => routine.statements) ?? [];
  await Promise.all(statements.map(statement =>
    enqueueSemanticStatement(statement, priority)
  ));
}

async function resolveAllSemanticInDirectory(
  directory: string,
  priority: SemanticPriority = 'request'
): Promise<void> {
  const statements: LazySemanticStatement[] = [];
  for (const [uri, analysis] of sourceAnalysisCache) {
    if (dirname(fileURLToPath(uri)) !== directory) {
      continue;
    }
    for (const routine of analysis.semantics?.routines ?? []) {
      statements.push(...routine.statements);
    }
  }
  await Promise.all(statements.map(statement =>
    enqueueSemanticStatement(statement, priority)
  ));
}

function scheduleIdleSemanticSweep(directory: string): void {
  semanticIdleDirectories.add(directory);
  if (semanticIdleTimer) {
    return;
  }
  semanticIdleTimer = setTimeout(() => {
    semanticIdleTimer = undefined;
    queueNextIdleSemanticStatement();
  }, 1200);
  semanticIdleTimer.unref();
}

function queueNextIdleSemanticStatement(): void {
  if (semanticQueue.length > 0 || semanticQueueRunning) {
    semanticIdleTimer = setTimeout(queueNextIdleSemanticStatement, 100);
    semanticIdleTimer.unref();
    return;
  }
  for (const directory of semanticIdleDirectories) {
    let nextStatement: LazySemanticStatement | undefined;
    for (const [uri, analysis] of sourceAnalysisCache) {
      if (dirname(fileURLToPath(uri)) !== directory) {
        continue;
      }
      nextStatement = analysis.semantics?.routines
        .flatMap(routine => routine.statements)
        .find(statement => statement.status === 'pending');
      if (nextStatement) {
        break;
      }
    }
    if (!nextStatement) {
      semanticIdleDirectories.delete(directory);
      continue;
    }
    void enqueueSemanticStatement(nextStatement, 'idle')
      .then(() => {
        semanticIdleTimer = setTimeout(queueNextIdleSemanticStatement, 40);
        semanticIdleTimer.unref();
      })
      .catch(error => connection.console.error(
        `Idle semantic resolution failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      ));
    return;
  }
}

function publishLazyDiagnostics(uri: string): void {
  const document = documents.get(uri);
  const analysis = sourceAnalysisCache.get(uri);
  if (!document || !analysis?.parsed || analysis.source !== document.getText()) {
    return;
  }
  const incomplete = (analysis.semantics?.unresolvedStatements ?? 0) > 0;
  publishDiagnostics(
    document,
    analysis.parsed,
    workspaceDuplicateDeclarationsByUri.get(uri) ?? [],
    incomplete
  );
}

function createLazyDocumentSemantics(
  uri: string,
  sourceAnalysis: SourceAnalysisCacheEntry,
  createRoutineCandidates: () => RoutineDeclaration[],
  globalVariables: ParsedDocument['globalVariables'],
  globalVariableSymbols: GlobalVariableSymbolTable
): LazyDocumentSemantics {
  const parsed = sourceAnalysis.parsed;
  if (!parsed) {
    throw new Error(`Cannot initialize semantic work for unparsed document ${uri}.`);
  }
  const routines = parsed.routines.map(declaration => {
    const routineState: LazySemanticRoutine = {
      declaration,
      statements: [],
      state: {
        hasValidBooleanReturn: false,
        hasDecodeInstruction: false
      }
    };
    routineState.statements = getRoutineStatementWorkItems(
      parsed.parserSource,
      declaration
    ).map((workItem, index) => ({
      uri,
      sourceAnalysis,
      routineState,
      workItem,
      index,
      status: 'pending',
      priority: 'idle',
      diagnostics: []
    }));
    return routineState;
  });
  return {
    source: sourceAnalysis.source,
    version: sourceAnalysis.version,
    revision: sourceAnalysis.revision,
    catalogKey: sourceAnalysis.catalogKey ?? '',
    routines,
    createRoutineCandidates,
    globalVariables,
    globalVariableSymbols,
    unresolvedStatements: routines.reduce(
      (total, routine) => total + routine.statements.length,
      0
    )
  };
}

function reuseResolvedSemanticPrefix(
  sourceAnalysis: SourceAnalysisCacheEntry,
  semantics: LazyDocumentSemantics,
  previous: LazyDocumentSemantics
): void {
  const parsed = sourceAnalysis.parsed;
  if (
    !parsed ||
    semantics.catalogKey !== previous.catalogKey ||
    semantics.source === previous.source
  ) {
    return;
  }
  for (const routine of semantics.routines) {
    const oldRoutine = previous.routines.find(candidate =>
      candidate.declaration.range.start === routine.declaration.range.start &&
      candidate.declaration.bodyRange.start ===
        routine.declaration.bodyRange.start &&
      candidate.declaration.name.normalizedName ===
        routine.declaration.name.normalizedName &&
      candidate.declaration.qualifier === routine.declaration.qualifier
    );
    if (!oldRoutine) {
      continue;
    }
    let prefixLength = 0;
    while (prefixLength < routine.statements.length) {
      const current = routine.statements[prefixLength];
      const prior = oldRoutine.statements[prefixLength];
      if (
        !prior ||
        prior.status !== 'resolved' ||
        prior.workItem.range.start !== current.workItem.range.start ||
        prior.workItem.range.end !== current.workItem.range.end ||
        previous.source.slice(
          prior.workItem.range.start,
          prior.workItem.range.end
        ) !== semantics.source.slice(
          current.workItem.range.start,
          current.workItem.range.end
        )
      ) {
        break;
      }
      current.status = 'resolved';
      current.diagnostics = [...prior.diagnostics];
      current.stateAfter = prior.stateAfter;
      prefixLength++;
    }
    if (prefixLength === 0) {
      continue;
    }
    const prefixEnd = routine.statements[prefixLength - 1]
      .workItem.range.end;
    const oldDeclaration = oldRoutine.declaration;
    const currentDeclaration = routine.declaration;
    const beforeEnd = <T extends { range: { end: number } }>(
      values: T[]
    ): T[] => values.filter(value => value.range.end <= prefixEnd);
    currentDeclaration.assignments = beforeEnd(oldDeclaration.assignments);
    currentDeclaration.outputs = beforeEnd(oldDeclaration.outputs);
    currentDeclaration.returnStatements = beforeEnd(
      oldDeclaration.returnStatements
    );
    currentDeclaration.simpleInstructions = beforeEnd(
      oldDeclaration.simpleInstructions
    );
    currentDeclaration.localVariables = beforeEnd(
      oldDeclaration.localVariables
    );
    currentDeclaration.memoryAllocations = beforeEnd(
      oldDeclaration.memoryAllocations
    );
    currentDeclaration.memoryDeallocations = beforeEnd(
      oldDeclaration.memoryDeallocations
    );
    currentDeclaration.conditionals = beforeEnd(
      oldDeclaration.conditionals
    );
    currentDeclaration.statements = oldDeclaration.statements.filter(
      range => range.end <= prefixEnd
    );
    currentDeclaration.processes = beforeEnd(oldDeclaration.processes);
    currentDeclaration.loopInstructions = beforeEnd(
      oldDeclaration.loopInstructions
    );
    currentDeclaration.computedFieldAccesses =
      oldDeclaration.computedFieldAccesses.filter(
        access => access.reference.range.end <= prefixEnd
      );
    currentDeclaration.listSpecialFieldAccesses =
      oldDeclaration.listSpecialFieldAccesses.filter(
        access => access.reference.range.end <= prefixEnd
      );
    currentDeclaration.calls = oldDeclaration.calls.filter(
      call => call.name.range.end <= prefixEnd
    );
    currentDeclaration.preservedParameters =
      oldDeclaration.preservedParameters.filter(
        parameter => parameter.range.end <= prefixEnd
      );
    currentDeclaration.loopBlocks = oldDeclaration.loopBlocks.filter(
      block => block.range.end <= prefixEnd
    );
    routine.state =
      routine.statements[prefixLength - 1].stateAfter ?? {
        hasValidBooleanReturn: false,
        hasDecodeInstruction: false
      };
    for (const statement of routine.statements.slice(0, prefixLength)) {
      parsed.diagnostics.push(...statement.diagnostics);
    }
    semantics.unresolvedStatements -= prefixLength;
  }
}

connection.onShutdown(async () => {
  await stopCpuProfiler();
});

documents.listen(connection);
/*connection.listen();*/
/*
void startCpuProfiler().finally(() => {
  connection.listen();
}
);*/
void (cpuProfileEnabled ? startCpuProfiler() : Promise.resolve()).finally(() => {
  connection.listen();
});

connection.onRequest('pop/profile/stop', async () => {
  await stopCpuProfiler();

  return {
    success: true
  };
});
