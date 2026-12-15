import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Uma condição seguida das declarações executadas quando ela é verdadeira.
 * As declarações do corpo vêm depois da vírgula, são separadas por ";"
 * e terminam no primeiro ".":
 *
 *   Se o número for menor do que o segundo número,
 *     Atribua o segundo número para o número;
 *     Retorne.
 *
 * Como em Plain English, a indentação é apenas visual, e uma condição
 * não pode conter outra condição.
 */
export class Se extends Declaracao {
    /** Uma comparação (`Condicao`) ou uma função usada como condição (`ChamadaDecisor`). */
    condicao: Construto;
    corpo: Declaracao[];

    constructor(linha: number, condicao: Construto, corpo: Declaracao[]) {
        super(linha);
        this.condicao = condicao;
        this.corpo = corpo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoSe(this);
    }
}
