import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Troca os valores de dois conceitos ou campos:
 * "Permute o numerador desta fração com o denominador desta fração."
 * Com duas listas encadeadas, troca os seus itens: "Permute as listas com as outras listas."
 */
export class Permute extends Declaracao {
    primeiro: ReferenciaContexto | AcessoPossessivo;
    segundo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, primeiro: ReferenciaContexto | AcessoPossessivo, segundo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.primeiro = primeiro;
        this.segundo = segundo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoPermute(this);
    }
}
