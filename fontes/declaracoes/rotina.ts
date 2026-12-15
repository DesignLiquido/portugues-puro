import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

export interface ParametroRotina {
    /** Nome do parâmetro, em minúsculas, usado no corpo: "segundo número". */
    nome: string;
    /** Tipo deduzido do nome, sem ordinais: "segundo número" -> "número" (resolvido pelo registro de tipos). */
    tipo: string;
}

/**
 * Uma parte de um cabeçalho: uma palavra fixa ("delimite", "para", "e"),
 * um parâmetro ("um número", "uma segunda caixa") ou um qualificador
 * ("(horizontalmente)"), que a chamada precisa repetir.
 */
export type UnidadeCabecalho =
    | { tipo: 'palavra', lexema: string }
    | { tipo: 'parametro', parametro: ParametroRotina }
    | { tipo: 'qualificador', texto: string };

/**
 * Um cabeçalho de rotina, como
 * "Rotina para que se delimite um número para um segundo número e um terceiro número:".
 * Uma rotina pode ter vários cabeçalhos alternativos, separados por ";".
 */
export interface Cabecalho {
    rotina: DefinicaoRotina;
    /** As unidades depois de "para que se" (ou de "para que se determine se", em funções). */
    unidades: UnidadeCabecalho[];
    parametros: ParametroRotina[];
    /** O cabeçalho como escrito, para mensagens de erro. */
    texto: string;
}

/**
 * Uma rotina ou função definida pelo programa.
 *
 *   Rotina para que se delimite um número para um segundo número e um terceiro número:
 *     Se o número for menor do que o segundo número, atribua o segundo número ao número.
 *     Se o número for maior do que o terceiro número, atribua o terceiro número ao número.
 *
 *   Função para que se determine se uma caixa é larga:
 *     Se a largura desta caixa for maior do que 100, diga sim.
 *     Diga não.
 *
 * O corpo é formado pelas linhas indentadas logo abaixo do cabeçalho.
 */
export class DefinicaoRotina extends Declaracao {
    cabecalhos: Cabecalho[];
    corpo: Declaracao[];
    /** Funções ("determine se") decidem sim ou não, e são usadas em condições. */
    eFuncao: boolean;
    /** Índice do símbolo logo após o último cabeçalho. Usado pelo avaliador sintático. */
    fimCabecalhos: number;

    constructor(linha: number, eFuncao: boolean) {
        super(linha);
        this.cabecalhos = [];
        this.corpo = [];
        this.eFuncao = eFuncao;
        this.fimCabecalhos = -1;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRotina(this);
    }
}
