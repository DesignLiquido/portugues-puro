import { VisitanteComumInterface } from '../interfaces/visitante-comum-interface';
import { Simbolo } from '../simbolo';
import { Construto } from './construto';
import tiposDeSimbolos from '../tipos-de-simbolos';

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
     * Os dígitos de um literal hexadecimal, sem o "$": "$00" -> "00". Uma variável de texto
     * recebe os bytes que eles formam: "A fonte Tahoma é um texto hexadecimal igual a $00."
     */
    digitosHexadecimais?: string;

    /**
     * @param simboloLiteral O símbolo do literal.
     * @param valor O valor, quando não é o literal do símbolo: `null` para "nil".
     */
    constructor(simboloLiteral: Simbolo, valor: ValorLiteral = simboloLiteral.literal) {
        super(simboloLiteral.linha);
        this.valor = valor;
        if (simboloLiteral.tipo === tiposDeSimbolos.HEXADECIMAL) this.digitosHexadecimais = simboloLiteral.lexema.slice(1);
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoLiteral(this);
    }
}
