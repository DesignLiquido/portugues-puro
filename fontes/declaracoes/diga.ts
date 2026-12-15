import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Encerra uma função com a sua decisão: "Diga sim." ou "Diga não."
 */
export class Diga extends Declaracao {
    valor: boolean;

    constructor(linha: number, valor: boolean) {
        super(linha);
        this.valor = valor;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoDiga(this);
    }
}
