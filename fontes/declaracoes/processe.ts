import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Chama uma função de uma biblioteca do sistema, como no original, que chama a API do Windows:
 *
 *     Processe "kernel32.dll" "MulDiv" com o número e o numerador desta fração
 *       e o denominador desta fração retornando o número.
 *
 * Os argumentos vêm depois de "com" ou "usando", separados por "e". O resultado vai para
 * o conceito depois de "retornando", "recebendo" ou "obtendo".
 *
 * Na forma indireta, a função é dada por um ponteiro em vez dos nomes da biblioteca e da função:
 * "Processe o ponteiro com a caixa."
 */
export class Processe extends Declaracao {
    biblioteca?: string;
    funcao?: string;
    ponteiro?: Construto;
    argumentos: Construto[];
    destino?: ReferenciaContexto | AcessoPossessivo;

    constructor(
        linha: number,
        externa: { biblioteca: string, funcao: string } | { ponteiro: Construto },
        argumentos: Construto[],
        destino?: ReferenciaContexto | AcessoPossessivo
    ) {
        super(linha);
        if ('ponteiro' in externa) {
            this.ponteiro = externa.ponteiro;
        } else {
            this.biblioteca = externa.biblioteca;
            this.funcao = externa.funcao;
        }
        this.argumentos = argumentos;
        this.destino = destino;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoProcesse(this);
    }
}
