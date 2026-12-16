import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * Um número seguido de uma unidade de medida: "2 quadrados", "3+1/2 polegadas", "1 centímetro".
 *
 * Como no original, o valor é convertido para a unidade de base, multiplicando-o pela escala
 * da unidade: com "Um quadrado são 1440 unidades numéricas.", "2 quadrados" vale 2880.
 */
export class QuantidadeComUnidade extends Construto {
    valor: Construto;
    unidade: string;

    constructor(linha: number, valor: Construto, unidade: string) {
        super(linha);
        this.valor = valor;
        this.unidade = unidade;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoQuantidadeComUnidade(this);
    }
}
