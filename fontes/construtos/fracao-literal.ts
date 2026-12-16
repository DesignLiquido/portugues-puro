import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * Uma fração escrita com números: "1/32", "254/100".
 *
 * Vale o quociente onde se espera um número. Passada a uma rotina cujo parâmetro é uma
 * estrutura com numerador e denominador, como "Rotina para que se vire para uma fração:",
 * vira essa estrutura: "Vire para 1/32." recebe uma fração com numerador 1 e denominador 32.
 */
export class FracaoLiteral extends Construto {
    numerador: number;
    denominador: number;

    constructor(linha: number, numerador: number, denominador: number) {
        super(linha);
        this.numerador = numerador;
        this.denominador = denominador;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoFracaoLiteral(this);
    }
}
