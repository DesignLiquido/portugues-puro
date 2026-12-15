import { CandidatoChamada } from "../declaracoes/chamada";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * Uma função usada como condição:
 *   Função para que se determine se uma caixa está dentro de uma segunda caixa: ...
 *   Se a caixa não estiver dentro da segunda caixa, retorne.
 */
export class ChamadaDecisor extends Construto {
    candidatos: CandidatoChamada[];
    negada: boolean;

    constructor(linha: number, candidatos: CandidatoChamada[], negada: boolean) {
        super(linha);
        this.candidatos = candidatos;
        this.negada = negada;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoChamadaDecisor(this);
    }
}
