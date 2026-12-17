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
export type TipoRotina = 'procedimento' | 'decisora' | 'funcao';

export class DefinicaoRotina extends Declaracao {
    /** Identificador único da rotina atribuído pelo catálogo de rotinas. */
    id: string;
    cabecalhos: Cabecalho[];
    corpo: Declaracao[];
    /** Funções ("determine se") decidem sim ou não, e são usadas em condições. */
    eFuncao: boolean;
    /** Classificação explícita da rotina para o interpretador e futuro backend LLVM. */
    tipoRotina: TipoRotina;
    /** Indica se a rotina pode ser usada como callback (convenção de chamada externa). */
    ehCallback: boolean;
    /** Índice do símbolo logo após o último cabeçalho. Usado pelo avaliador sintático. */
    fimCabecalhos: number;
    /** Identificadores de rotinas referenciadas via "Empregue". */
    empregos: string[];

    constructor(linha: number, eFuncao: boolean) {
        super(linha);
        this.id = "";
        this.cabecalhos = [];
        this.corpo = [];
        this.eFuncao = eFuncao;
        this.tipoRotina = eFuncao ? 'decisora' : 'procedimento';
        this.ehCallback = false;
        this.fimCabecalhos = -1;
        this.empregos = [];
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRotina(this);
    }
}
