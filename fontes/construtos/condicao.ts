import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Construto } from "./construto";

/**
 * Operadores de comparação reconhecidos em condições.
 *
 * - igual:         "Se o número for 0", "Se o número for igual a 0"
 * - diferente:     "Se o número for diferente de 0"
 * - menor / maior: "Se o número for menor do que 10"
 * - menorOuIgual / maiorOuIgual: "Se o número for menor ou igual a 10"
 * - entre:         "Se o número estiver entre 1 e 10" (inclusivo)
 * - vazio:         "Se o texto estiver em branco", "Se o texto estiver vazio"
 * - inexistente:   "Se a caixa for inexistente"
 * - comeca:        "Se a string começa com "x"", "Se a string começar com o prefixo"
 * - termina:       "Se a string termina com ".pop"", "Se a string terminar com o sufixo"
 * - contem:        "Se a string contém "x"", "Se os vértices contiverem o vértice"
 * - contido:       "Se o subtexto estiver na string", "Se o vértice estiver nos vértices"
 * - ativo:         "Se o sinalizador estiver ativo"
 * - inativo:       "Se o sinalizador estiver inativo"
 *
 * Como na biblioteca original, comparações entre textos não diferenciam maiúsculas de minúsculas.
 * Com o qualificador "(comparação de caracteres acentuados)", também ignoram acentos:
 * "Se a palavra for "ação" (comparação de caracteres acentuados)" vale para "Acao".
 */
export type OperadorCondicao =
    | 'igual'
    | 'diferente'
    | 'menor'
    | 'maior'
    | 'menorOuIgual'
    | 'maiorOuIgual'
    | 'entre'
    | 'vazio'
    | 'inexistente'
    | 'ativo'
    | 'inativo'
    | 'comeca'
    | 'termina'
    | 'contem'
    | 'contido';

/**
 * Uma condição de uma declaração "Se".
 * Ex.: "o número não for menor do que 10" ->
 *   esquerda: "o número", negada: true, operador: "menor", direita: 10.
 */
export class Condicao extends Construto {
    esquerda: Construto;
    operador: OperadorCondicao;
    negada: boolean;
    /** O valor comparado, para operadores binários. */
    direita?: Construto;
    /** O limite superior, para o operador "entre". */
    direitaFinal?: Construto;
    /** Se textos são comparados ignorando acentos, além de maiúsculas e minúsculas. */
    ignorarAcentos = false;

    constructor(
        linha: number,
        esquerda: Construto,
        operador: OperadorCondicao,
        negada: boolean,
        direita?: Construto,
        direitaFinal?: Construto
    ) {
        super(linha);
        this.esquerda = esquerda;
        this.operador = operador;
        this.negada = negada;
        this.direita = direita;
        this.direitaFinal = direitaFinal;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarExpressaoCondicao(this);
    }
}
