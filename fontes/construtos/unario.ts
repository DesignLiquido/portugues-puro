import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * O sinal negativo antes de um valor: "-1", "- o número".
 */
export class Unario extends Construto {
    operando: Construto;

    constructor(linha: number, operando: Construto) {
        super(linha);
        this.operando = operando;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoUnario(this);
    }
}
