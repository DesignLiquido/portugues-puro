import { CatalogoRotinas } from "../avaliador-sintatico/catalogo-rotinas";
import { Declaracao } from "../declaracoes/declaracao";
import { EntradaExternaInterface } from "./entrada-externa-interface";
import { InformacaoTipoInterface } from "./informacao-tipo-interface";
import { TemporizadorFaseInterface } from "./temporizador-fase-interface";
import { VariavelGlobalResolvidaInterface } from "./variavel-global-resolvida-interface";

/**
 * Contrato unificado produzido pelo frontend (lexador + avaliador sintático +
 * pré-passagens semânticas) para consumo pelo interpretador AST ou por um
 * futuro backend gerador de LLVM IR.
 */
export interface ProgramaResolvidoInterface {
    /** Declarações da AST com chamadas canônicas e metadados de rotina. */
    declaracoes: Declaracao[];
    /** Tabela de tipos resolvidos com tamanhos, ponteiros e escalas. */
    tipos: Map<string, InformacaoTipoInterface>;
    /** Variáveis globais resolvidas e constantes avaliadas. */
    globais: Map<string, VariavelGlobalResolvidaInterface>;
    /** Catálogo indexado de rotinas e cabeçalhos. */
    catalogoRotinas: CatalogoRotinas;
    /** Declarações externas (`DLL's`) coletadas do programa. */
    externas: EntradaExternaInterface[];
    /** Erros semânticos ou de validação coletados nas pré-passagens. */
    erros: string[];
    /** Temporizadores por fase do pipeline. */
    temporizadores: TemporizadorFaseInterface[];
}
