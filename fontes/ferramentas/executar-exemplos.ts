/**
 * Executa os programas de exemplo do Português Puro original contra este interpretador
 * e relata o que ainda falta implementar.
 *
 * Uso:
 *
 *     yarn executar-exemplos "<caminho>/PAL-1000" "<caminho>/recursos/Algoritmos de Exemplo/CEL-1000" [--executar]
 *
 * Como no compilador original, cada pasta com código-fonte é um programa: todos os seus
 * arquivos (sem extensão ou com extensão ".pop") são lidos juntos, em Windows-1252.
 * Pastas são procuradas recursivamente a partir de cada caminho dado.
 *
 * Para cada programa, o relatório mostra quantas declarações de alto nível foram lidas,
 * quantas falharam e a primeira falha, com o arquivo e a linha. Ao final, as mensagens de
 * erro são agrupadas e ordenadas pela quantidade de ocorrências em todos os programas.
 *
 * Com `--executar`, os programas são executados a partir da rotina "execute o programa", por no
 * máximo alguns segundos, e o primeiro erro de execução é mostrado. Declarações com falhas de leitura
 * ficam de fora, como no modo de recuperação do avaliador. A saída dos programas é descartada.
 *
 * Com `--filtro <texto>`, lista também todas as falhas cuja mensagem contém o texto.
 */
import * as sistemaArquivos from 'fs';
import * as caminho from 'path';

import { Lexador } from '../lexador/lexador';
import { AvaliadorSintatico } from '../avaliador-sintatico/avaliador-sintatico';
import { Interpretador } from '../interpretador/interpretador';

/** Um arquivo de código-fonte já decodificado. */
export interface ArquivoFonte {
    nome: string;
    texto: string;
}

/** Uma falha de leitura ou de execução, localizada no seu arquivo. */
export interface Falha {
    etapa: 'lexador' | 'avaliador' | 'execução';
    arquivo?: string;
    linha?: number;
    mensagem: string;
    trecho?: string;
}

/** O resultado da análise de um programa. */
export interface RelatorioPrograma {
    declaracoes: number;
    falhas: Falha[];
    execucao?: Falha | 'ok' | 'tempo esgotado';
}

/** Uma posição no texto concatenado, convertida para o arquivo de origem. */
interface Origem {
    arquivo: string;
    linha: number;
    trecho: string;
}

/**
 * Junta os arquivos em um só código, guardando onde cada arquivo começa
 * para que as linhas das falhas possam ser atribuídas ao arquivo certo.
 */
function concatenar(arquivos: ArquivoFonte[]): { linhas: string[], origem: (linha: number) => Origem | undefined } {
    const linhas: string[] = [];
    const inicios: { arquivo: string, inicio: number }[] = [];
    for (const arquivo of arquivos) {
        inicios.push({ arquivo: arquivo.nome, inicio: linhas.length });
        linhas.push(...arquivo.texto.split(/\r?\n/));
    }

    const origem = (linha: number): Origem | undefined => {
        if (!linha || linha < 1 || linha > linhas.length) return undefined;
        let atual = inicios[0];
        for (const inicio of inicios) {
            if (inicio.inicio < linha) atual = inicio;
        }
        return { arquivo: atual.arquivo, linha: linha - atual.inicio, trecho: linhas[linha - 1].trim() };
    };

    return { linhas, origem };
}

/** Completa a falha com o arquivo, a linha relativa ao arquivo e o texto da linha. */
function localizar(falha: Falha, origem: (linha: number) => Origem | undefined): Falha {
    const encontrada = origem(falha.linha);
    return encontrada ? { ...falha, arquivo: encontrada.arquivo, linha: encontrada.linha, trecho: encontrada.trecho } : falha;
}

/**
 * Lê (e, se pedido, executa) um programa formado pelos arquivos dados.
 * @param arquivos Os arquivos do programa, na ordem em que devem ser lidos.
 * @param executar Se verdadeiro, executa "execute o programa", sem as declarações com falhas de leitura.
 * @param limiteMs Tempo máximo de execução, em milissegundos.
 */
export async function analisarPrograma(arquivos: ArquivoFonte[], executar = false, limiteMs = 3000): Promise<RelatorioPrograma> {
    const { linhas, origem } = concatenar(arquivos);
    const lexador = new Lexador();
    const avaliador = new AvaliadorSintatico();

    const resultadoLexador = lexador.mapear(linhas);
    const falhas: Falha[] = resultadoLexador.erros.map(erro =>
        localizar({ etapa: 'lexador', linha: erro.linha, mensagem: erro.mensagem }, origem));

    const declaracoes = avaliador.analisarComRecuperacao(resultadoLexador.simbolos);
    for (const erro of avaliador.erros) {
        falhas.push(localizar({ etapa: 'avaliador', linha: erro.simbolo?.linha, mensagem: erro.message }, origem));
    }
    falhas.sort((a, b) => (a.arquivo ?? '').localeCompare(b.arquivo ?? '') || (a.linha ?? 0) - (b.linha ?? 0));

    const relatorio: RelatorioPrograma = { declaracoes: declaracoes.length, falhas };
    if (!executar) return relatorio;

    relatorio.execucao = await executarPrograma(arquivos, limiteMs);
    return relatorio;
}

/**
 * Executa o programa chamando a rotina "execute o programa", como faz o original.
 * Devolve o primeiro erro de execução, "ok" ou "tempo esgotado".
 */
async function executarPrograma(arquivos: ArquivoFonte[], limiteMs: number): Promise<Falha | 'ok' | 'tempo esgotado'> {
    const { linhas, origem } = concatenar([...arquivos, { nome: '(início)', texto: 'Execute o programa.' }]);
    const simbolos = new Lexador().mapear(linhas).simbolos;
    // Com recuperação: as declarações que não puderam ser lidas ficam de fora, e as demais são executadas.
    const declaracoes = new AvaliadorSintatico().analisarComRecuperacao(simbolos);

    const interpretador = new Interpretador(() => {});
    let temporizador: NodeJS.Timeout;
    const tempoEsgotado = new Promise<'tempo esgotado'>(resolver => {
        temporizador = setTimeout(() => resolver('tempo esgotado'), limiteMs);
    });
    const execucao = interpretador.interpretar(declaracoes).then(() => 'concluído' as const);

    try {
        const resultado = await Promise.race([execucao, tempoEsgotado]);
        if (resultado === 'tempo esgotado') return resultado;
    } catch (erro: any) {
        return localizar({ etapa: 'execução', linha: erro?.linha ?? erro?.simbolo?.linha, mensagem: erro?.message ?? String(erro) }, origem);
    } finally {
        clearTimeout(temporizador);
    }

    const erro = interpretador.erros[0];
    if (!erro) return 'ok';
    const mensagem = erro.erroInterno?.message ?? erro.mensagem ?? (erro as any).message ?? String(erro);
    return localizar({ etapa: 'execução', linha: erro.linha ?? erro.simbolo?.linha, mensagem }, origem);
}

/**
 * Agrupa mensagens que diferem só por trechos longos citados entre aspas ou por números,
 * como as linhas em `A variável global "x" já foi declarada na linha 12.`.
 * Citações de uma só palavra, como o verbo em `Declaração não reconhecida iniciada por "Processe"`,
 * são mantidas, porque dizem o que falta implementar.
 */
export function agruparMensagem(mensagem: string): string {
    return mensagem
        .replace(/"([^"]*)"/g, (citacao, conteudo: string) => /^[^\s]+$/.test(conteudo) ? citacao : '"…"')
        .replace(/\b\d+\b/g, 'N');
}

/** Indica se o arquivo parece ser código-fonte do Português Puro. */
function ehCodigoFonte(arquivo: string): boolean {
    const extensao = caminho.extname(arquivo).toLowerCase();
    if (extensao !== '' && extensao !== '.pop') return false;
    const conteudo = sistemaArquivos.readFileSync(arquivo);
    // Documentos do editor original ("ream ...") ficam na mesma pasta, mas não são código.
    return conteudo.length > 0 && !conteudo.includes(0) && !conteudo.subarray(0, 5).equals(Buffer.from('ream '));
}

/** Encontra, a partir de `raiz`, as pastas que têm código-fonte e os seus arquivos. */
function encontrarProgramas(raiz: string): { pasta: string, arquivos: string[] }[] {
    const programas: { pasta: string, arquivos: string[] }[] = [];
    const visitar = (pasta: string) => {
        const entradas = sistemaArquivos.readdirSync(pasta, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
        const arquivos = entradas
            .filter(entrada => entrada.isFile())
            .map(entrada => caminho.join(pasta, entrada.name))
            .filter(ehCodigoFonte);
        if (arquivos.length > 0) programas.push({ pasta, arquivos });
        entradas.filter(entrada => entrada.isDirectory()).forEach(entrada => visitar(caminho.join(pasta, entrada.name)));
    };
    visitar(raiz);
    return programas;
}

function descreverFalha(falha: Falha): string {
    const local = falha.arquivo ? `${falha.arquivo}:${falha.linha}` : 'posição desconhecida';
    return `${local} (${falha.etapa}): ${falha.mensagem}` + (falha.trecho ? `\n      > ${falha.trecho}` : '');
}

async function principal(argumentos: string[]) {
    const executar = argumentos.includes('--executar');
    const posicaoFiltro = argumentos.indexOf('--filtro');
    const filtro = posicaoFiltro >= 0 ? argumentos[posicaoFiltro + 1] : undefined;
    const raizes = argumentos.filter((argumento, indice) =>
        argumento !== '--executar' && indice !== posicaoFiltro && (posicaoFiltro < 0 || indice !== posicaoFiltro + 1));
    if (raizes.length === 0 || (posicaoFiltro >= 0 && !filtro)) {
        console.error('Uso: yarn executar-exemplos <pasta> [<pasta> ...] [--executar] [--filtro <texto>]');
        process.exit(1);
    }

    const decodificador = new TextDecoder('windows-1252');
    const grupos = new Map<string, { quantidade: number, exemplo: Falha, pasta: string }>();
    let totalDeclaracoes = 0;
    let totalFalhas = 0;
    const execucoes = new Map<string, number>();

    for (const raiz of raizes) {
        for (const { pasta, arquivos } of encontrarProgramas(raiz)) {
            const fontes = arquivos.map(arquivo => ({
                nome: caminho.basename(arquivo),
                texto: decodificador.decode(sistemaArquivos.readFileSync(arquivo)),
            }));
            const relatorio = await analisarPrograma(fontes, executar);
            totalDeclaracoes += relatorio.declaracoes;
            totalFalhas += relatorio.falhas.length;

            const nomePasta = caminho.relative(caminho.dirname(raiz), pasta) || pasta;
            console.log(`\n${nomePasta}: ${relatorio.declaracoes} declarações lidas, ${relatorio.falhas.length} falhas`);
            if (relatorio.falhas.length > 0) console.log(`  primeira: ${descreverFalha(relatorio.falhas[0])}`);
            if (relatorio.execucao) {
                console.log(`  execução: ${typeof relatorio.execucao === 'string' ? relatorio.execucao : descreverFalha(relatorio.execucao)}`);
                execucoes.set(typeof relatorio.execucao === 'string' ? relatorio.execucao : 'erro', (execucoes.get(typeof relatorio.execucao === 'string' ? relatorio.execucao : 'erro') ?? 0) + 1);
            }

            for (const falha of relatorio.falhas) {
                if (filtro && falha.mensagem.includes(filtro)) console.log(`  - ${descreverFalha(falha)}`);
                const chave = agruparMensagem(falha.mensagem);
                const grupo = grupos.get(chave);
                if (grupo) grupo.quantidade++;
                else grupos.set(chave, { quantidade: 1, exemplo: falha, pasta: nomePasta });
            }
        }
    }

    console.log(`\nTotal: ${totalDeclaracoes} declarações lidas, ${totalFalhas} falhas.`);
    if (executar) {
        console.log(`Execuções: ${[...execucoes.entries()].map(([resultado, quantidade]) => `${quantidade} ${resultado}`).join(', ')}.`);
    }
    console.log('\nFalhas mais frequentes:');
    [...grupos.entries()]
        .sort((a, b) => b[1].quantidade - a[1].quantidade)
        .slice(0, 25)
        .forEach(([chave, grupo]) => {
            console.log(`\n  ${grupo.quantidade}× ${chave}`);
            console.log(`    ex.: ${grupo.pasta}/${descreverFalha(grupo.exemplo)}`);
        });

    process.exit(0);
}

if (require.main === module) {
    principal(process.argv.slice(2));
}
