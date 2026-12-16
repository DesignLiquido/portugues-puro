import { VisitanteComumInterface } from '../interfaces/visitante-comum-interface';
import { Simbolo } from '../simbolo';
import { Construto } from './construto';

export type Fração = {
    numerador: number,
    denominador: number
}

export type NumeroHexadecimal = {    
    valor: string // Valor do número hexadecimal, armazenado como string
}

export type ValorLiteral = number | string | number[] | string[] | Fração | NumeroHexadecimal | any;

export class Literal extends Construto {
    valor: ValorLiteral;

    /**
     * @param simboloLiteral O símbolo do literal.
     * @param valor O valor, quando não é o literal do símbolo: `null` para "nil".
     */
    constructor(simboloLiteral: Simbolo, valor: ValorLiteral = simboloLiteral.literal) {
        super(simboloLiteral.linha);
        this.valor = valor;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoLiteral(this);
    }
}
