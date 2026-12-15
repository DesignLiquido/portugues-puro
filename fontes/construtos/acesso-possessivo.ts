import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Simbolo } from "../simbolo";
import { Construto } from "./construto";
import { ReferenciaContexto } from "./referencia-contexto";

/**
 * Acesso a um campo de uma estrutura por meio de um possessivo.
 *
 * Ex.: "a coordenada X desta caixa" -> campo "coordenada x", dono "caixa".
 *
 * Possessivos podem ser encadeados, sempre da direita para a esquerda:
 * "o cursor da coluna desta seleção desta caixa de texto" ->
 *   AcessoPossessivo("cursor da coluna",
 *     AcessoPossessivo("seleção",
 *       ReferenciaContexto("caixa de texto")))
 */
export class AcessoPossessivo extends Construto {
    /** O artigo que introduz o acesso ("a", "o"), se houver. */
    referenciaConceito: Simbolo | null;
    simbolosCampo: Simbolo[];
    /** O nome do campo, em minúsculas. */
    campo: string;
    /** O dono do campo: um conceito do contexto ou outro acesso possessivo. */
    dono: ReferenciaContexto | AcessoPossessivo;

    constructor(
        linha: number,
        referenciaConceito: Simbolo | null,
        simbolosCampo: Simbolo[],
        dono: ReferenciaContexto | AcessoPossessivo
    ) {
        super(linha);
        this.referenciaConceito = referenciaConceito;
        this.simbolosCampo = simbolosCampo;
        this.campo = simbolosCampo.map(s => s.lexema).join(' ').toLowerCase();
        this.dono = dono;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoAcessoPossessivo(this);
    }
}
