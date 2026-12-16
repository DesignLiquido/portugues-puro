import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Esvazia um conceito ou campo: "Esvazie o elemento.", "Esvazie os vértices."
 *
 * - Itens de lista e campos de referência passam a ser inexistentes.
 * - Listas encadeadas perdem todos os seus itens.
 * - Os demais valores voltam ao valor inicial do seu tipo: 0, "", "não"
 *   ou uma estrutura com os campos iniciais.
 */
export class Esvazie extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoEsvazie(this);
    }
}
