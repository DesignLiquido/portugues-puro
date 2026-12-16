import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Protege um parâmetro de rotina: "Preserve o número." (ou "Isole", "Conserve").
 *
 * A partir daí, "o número" é uma cópia local, e as alterações feitas pela rotina não
 * chegam a quem a chamou. O valor de quem chamou continua acessível como "o número original".
 */
export class Preserve extends Declaracao {
    parametro: ReferenciaContexto;

    constructor(linha: number, parametro: ReferenciaContexto) {
        super(linha);
        this.parametro = parametro;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoPreserve(this);
    }
}
