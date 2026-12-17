import { CampoEstrutura } from "../declaracoes/estrutura";

/**
 * Representa a razão de escala de um tipo numérico com unidade de medida.
 */
export interface RazaoEscalaInterface {
    /** Numerador da razão em relação ao tipo base. */
    numerador: number;
    /** Denominador da razão em relação ao tipo base (nunca zero). */
    denominador: number;
}

/**
 * Informações resolvidas de um tipo (tamanho, alinhamento, ponteiro e escala),
 * compartilhadas entre o interpretador AST e o futuro backend LLVM.
 */
export interface InformacaoTipoInterface {
    /** Nome canônico do tipo em minúsculas. */
    nome: string;
    /** Forma plural principal inferida para o tipo. */
    plural: string;
    /** Nome do tipo base, quando derivado. */
    tipoBase?: string;
    /** Comprimento total em bytes na memória. */
    comprimentoBytes: number;
    /** Alinhamento em bytes na memória. */
    alinhamento: number;
    /** Indica se o tipo é numérico. */
    ehNumerico: boolean;
    /** Nome do tipo apontado, quando for um ponteiro. */
    apontaPara?: string;
    /** Campos da estrutura, quando composto. */
    campos?: CampoEstrutura[];
    /** Razão de escala em relação ao tipo base, quando houver unidade de medida. */
    razaoDeEscala?: RazaoEscalaInterface;
}
