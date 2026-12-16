import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * Um valor visto como outro tipo, como no original: "a caixa arredondada tal como uma caixa",
 * "o byte tal como um byte".
 *
 * Uma estrutura vista como uma estrutura aparentada (o tipo base, um derivado ou um irmão)
 * vira uma cópia desse tipo, com os campos copiados na ordem, como em "Converta".
 * Assim, escolhe rotinas que recebem esse tipo. Outros valores ficam como estão.
 */
export class TalComo extends Construto {
    valor: Construto;
    tipo: string;

    constructor(linha: number, valor: Construto, tipo: string) {
        super(linha);
        this.valor = valor;
        this.tipo = tipo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoTalComo(this);
    }
}
