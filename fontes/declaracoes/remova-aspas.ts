import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Remove as aspas de um texto citado, no próprio texto, como na biblioteca original:
 * "Remova as aspas da string.", "Remova as aspas dessa string."
 *
 * Se o texto começa com aspas duplas, perde o primeiro e o último caractere, e as aspas
 * duplicadas no meio ("") voltam a ser simples. Textos que não começam com aspas ficam como estão.
 */
export class RemovaAspas extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRemovaAspas(this);
    }
}
