import { CandidatoChamada } from "../interfaces/candidato-chamada";
import { ChamadaCanonicaInterface } from "../interfaces/chamada-canonica-interface";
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
    /**
     * Chamada canônica preenchida quando a invocação resolve inequivocamente
     * para uma única função decisora.
     */
    chamadaCanonica?: ChamadaCanonicaInterface;

    constructor(linha: number, candidatos: CandidatoChamada[], negada: boolean) {
        super(linha);
        this.candidatos = candidatos;
        this.negada = negada;
        if (candidatos.length === 1 && candidatos[0].cabecalho.rotina.id) {
            this.chamadaCanonica = {
                rotinaId: candidatos[0].cabecalho.rotina.id,
                cabecalho: candidatos[0].cabecalho,
                argumentos: candidatos[0].argumentos,
                negada
            };
        }
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoChamadaDecisor(this);
    }
}
