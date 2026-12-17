import { Falha } from "./falha";

/** O resultado da análise de um programa. */
export interface RelatorioPrograma {
    declaracoes: number;
    falhas: Falha[];
    execucao?: Falha | 'ok' | 'tempo esgotado';
}
