import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * "junto com" representa todos os operadores de concatenação de textos:
 * "junto com", "juntamente com", "seguido de", "acompanhado de" e suas variações.
 */
export type OperadorAritmetico = 'mais' | 'menos' | 'vezes' | 'dividido por' | 'junto com';

/**
 * Uma operação aritmética entre dois valores, "a altura menos 1",
 * ou uma concatenação de textos, "o nome junto com o sobrenome".
 *
 * Como em Plain English, não há precedência entre operadores: a expressão
 * é avaliada da esquerda para a direita. Assim, "a altura menos 1 vezes a contagem"
 * significa "(a altura menos 1) vezes a contagem", como se lê em português.
 */
export class Binario extends Construto {
    esquerda: Construto;
    operador: OperadorAritmetico;
    direita: Construto;

    constructor(linha: number, esquerda: Construto, operador: OperadorAritmetico, direita: Construto) {
        super(linha);
        this.esquerda = esquerda;
        this.operador = operador;
        this.direita = direita;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoBinario(this);
    }
}
