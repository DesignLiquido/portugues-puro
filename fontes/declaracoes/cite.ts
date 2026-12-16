import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Cita um texto, no próprio texto, como na biblioteca original: "Cite a string."
 *
 * O texto fica entre aspas duplas, e as aspas que ele já tinha são duplicadas,
 * como nos textos literais: diga "olá" -> "diga ""olá""". "Remova as aspas" desfaz a citação.
 */
export class Cite extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoCite(this);
    }
}
