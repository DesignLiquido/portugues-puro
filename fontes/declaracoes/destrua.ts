import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Destrói um item de lista ou uma lista inteira, como a rotina de destruição
 * gerada pelo compilador original: "Destrua o vértice.", "Destrua as linhas de texto."
 *
 * - Um item sai da lista em que está; os itens e listas que ele contém (exceto os
 *   apontados por campos de referência) também são destruídos; e o item passa a ser inexistente.
 * - Uma lista tem cada um dos seus itens destruído e fica vazia.
 */
export class Destrua extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoDestrua(this);
    }
}
