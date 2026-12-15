import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

export type VerboAritmetico = 'adicione' | 'subtraia' | 'multiplique' | 'divida';

/**
 * Comandos aritméticos que alteram o valor de um conceito ou campo:
 *   Adicione 1 para o contador.
 *   Subtraia 2 desde a largura desta caixa.
 *   Multiplique o número por 10.
 *   Divida a largura pela altura.
 */
export class OperacaoAritmetica extends Declaracao {
    verbo: VerboAritmetico;
    /** O conceito ou campo que recebe o resultado. */
    alvo: ReferenciaContexto | AcessoPossessivo;
    /** O valor somado, subtraído, multiplicado ou dividido. */
    operando: Construto;

    constructor(linha: number, verbo: VerboAritmetico, alvo: ReferenciaContexto | AcessoPossessivo, operando: Construto) {
        super(linha);
        this.verbo = verbo;
        this.alvo = alvo;
        this.operando = operando;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoOperacaoAritmetica(this);
    }
}
