import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

export type OperadorAritmetico = 'mais' | 'menos' | 'vezes' | 'dividido por';

/**
 * Uma operação aritmética entre dois valores: "a altura menos 1".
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
