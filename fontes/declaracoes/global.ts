import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";
import { Estrutura } from "./estrutura";

/**
 * Uma variável global, declarada como na biblioteca original:
 *
 * - "O código de retorno é um número.": com o valor inicial do tipo;
 * - "O número pi é uma fração igual a 3141592653/1000000000.": com um valor inicial;
 * - "O servidor padrão é "localhost".": com um valor inicial, de que se deduz o tipo;
 * - "O mouse é uma estrutura com uma tecla denominada botão esquerdo e uma tecla denominada botão direito.":
 *   com um tipo próprio, de campos declarados ali. O tipo base pode ser "estrutura", "lista" ou outra estrutura,
 *   e nesse caso a variável vale também como uma dela, como nos tipos do programa.
 *
 * Como no compilador original, as variáveis globais existem desde o início da execução,
 * qualquer que seja a posição da declaração, e podem ser alteradas depois.
 */
export class Global extends Declaracao {
    nome: string;
    tipo?: string;
    valor?: Construto;
    /** O tipo próprio da variável, quando ela é declarada com "com" e campos. `tipo` é então o nome dele. */
    tipoProprio?: Estrutura;

    constructor(linha: number, nome: string, tipo?: string, valor?: Construto, tipoProprio?: Estrutura) {
        super(linha);
        this.nome = nome;
        this.tipo = tipo;
        this.valor = valor;
        this.tipoProprio = tipoProprio;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoGlobal(this);
    }
}
