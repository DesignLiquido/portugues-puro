import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";
import { ParametroRotina } from "../interfaces/parametro-rotina";
import { Cabecalho } from "../interfaces/cabecalho";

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
 * O corpo é formado pelas linhas indentadas logo abaixo do cabeçalho. Em programas com a rotina
 * principal ("Rotina para que se execute o programa:"), como no compilador original, o corpo vai
 * até o próximo cabeçalho, definição de tipo ou variável global, independentemente da indentação.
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
    /**
     * Se é a rotina principal, "Rotina para que se execute o programa:". Como no compilador
     * original, ela é executada automaticamente, depois das declarações de alto nível.
     */
    ePrincipal: boolean;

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
        this.ePrincipal = false;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRotina(this);
    }
}
