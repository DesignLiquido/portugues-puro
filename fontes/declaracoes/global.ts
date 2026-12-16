import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Uma variável global, declarada como na biblioteca original:
 *
 * - "O código de retorno é um número.": com o valor inicial do tipo;
 * - "O número pi é uma fração igual a 3141592653/1000000000.": com um valor inicial;
 * - "O servidor padrão é "localhost".": com um valor inicial, de que se deduz o tipo.
 *
 * Como no compilador original, as variáveis globais existem desde o início da execução,
 * qualquer que seja a posição da declaração, e podem ser alteradas depois.
 */
export class Global extends Declaracao {
    nome: string;
    tipo?: string;
    valor?: Construto;

    constructor(linha: number, nome: string, tipo?: string, valor?: Construto) {
        super(linha);
        this.nome = nome;
        this.tipo = tipo;
        this.valor = valor;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoGlobal(this);
    }
}
