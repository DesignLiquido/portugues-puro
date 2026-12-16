import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Devolve um valor ao valor inicial do seu tipo: "Limpe a string.", "Limpe a fração."
 *
 * - Números voltam a 0, textos a "", sinalizadores a "não", e estruturas
 *   têm todos os seus campos limpos.
 * - Listas encadeadas perdem todos os seus itens.
 * - Itens de lista e estruturas apontadas por campos de referência são limpos
 *   no lugar: continuam onde estão (um item continua na sua lista), com os campos iniciais.
 *
 * Diferente de "Esvazie", que torna itens e referências inexistentes.
 */
export class Limpe extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoLimpe(this);
    }
}
