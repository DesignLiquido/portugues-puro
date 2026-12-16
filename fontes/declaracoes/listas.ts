import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Dá a um conceito ou campo um valor novo, com os valores iniciais do seu tipo:
 * "Crie um vértice." Assim, um mesmo nome pode ser usado para montar vários itens de uma lista.
 */
export class Crie extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoCrie(this);
    }
}

/**
 * Acrescenta um item ao fim de uma lista encadeada, "Acrescente o vértice aos vértices.",
 * todos os itens de outra lista, "Acrescente os vértices novos aos vértices.",
 * ou um texto ao fim de outro, "Acrescente "!" ao nome."
 */
export class Acrescente extends Declaracao {
    valor: Construto;
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, valor: Construto, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.valor = valor;
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAcrescente(this);
    }
}

/**
 * Retira um item de uma lista encadeada: "Remova o vértice desde os vértices."
 * O item continua existindo e pode ser acrescentado a outra lista.
 */
export class Remova extends Declaracao {
    item: Construto;
    lista: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, item: Construto, lista: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.item = item;
        this.lista = lista;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRemova(this);
    }
}

/**
 * Insere um item, ou todos os itens de outra lista, em uma lista encadeada,
 * antes ou depois de um item que já está nela:
 * "Insira o vértice aos vértices após o segundo vértice.",
 * "Insira a página às páginas antes dessa página selecionada."
 *
 * Em textos, a referência é a posição de um caractere, contada a partir de 1,
 * ou um trecho, cuja primeira ocorrência marca o lugar:
 * "Insira "-" para a string antes do caractere 3.", "Insira ", " para a saudação após "Olá"."
 */
export class Insira extends Declaracao {
    valor: Construto;
    alvo: ReferenciaContexto | AcessoPossessivo;
    posicao: 'antes' | 'após';
    referencia: Construto;

    constructor(linha: number, valor: Construto, alvo: ReferenciaContexto | AcessoPossessivo, posicao: 'antes' | 'após', referencia: Construto) {
        super(linha);
        this.valor = valor;
        this.alvo = alvo;
        this.posicao = posicao;
        this.referencia = referencia;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoInsira(this);
    }
}

/**
 * Avança um item pela lista, como um cursor: "Obtenha um vértice desde os vértices."
 *
 * Se o item não estiver na lista, ele passa a ser o primeiro item; se estiver,
 * passa a ser o seguinte. Depois do último item, ou se a lista estiver vazia, ele
 * passa a ser inexistente. Com "(regressivamente)", a lista é percorrida do último
 * item ao primeiro. Assim, a lista é percorrida com:
 *
 *     Itere.
 *       Obtenha um vértice desde os vértices.
 *       Se o vértice for inexistente, pare.
 *       ...
 *     Reitere.
 *
 * Com um texto, "Obtenha um caractere desde a string." retira o primeiro caractere
 * do texto (ou o último, regressivamente). Se o texto estiver vazio, o caractere
 * obtido também é vazio.
 */
export class Obtenha extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;
    origem: ReferenciaContexto | AcessoPossessivo;
    regressivamente: boolean;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo, origem: ReferenciaContexto | AcessoPossessivo, regressivamente: boolean) {
        super(linha);
        this.alvo = alvo;
        this.origem = origem;
        this.regressivamente = regressivamente;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoObtenha(this);
    }
}

/**
 * Ordena os itens de uma lista encadeada pelo valor de um campo:
 * "Classifique as tarefas por prioridade.", "Classifique os elementos pelo nome (decrescentemente)."
 *
 * Números são comparados pelo valor; textos, em ordem alfabética, sem distinguir
 * maiúsculas de minúsculas nem letras acentuadas. A ordenação é estável:
 * itens com valores iguais mantêm a ordem em que estavam.
 */
export class Classifique extends Declaracao {
    lista: ReferenciaContexto | AcessoPossessivo;
    /** O campo dos itens que define a ordem. Quando ausente, os itens precisam ter um único campo. */
    campo?: string;
    decrescente: boolean;

    constructor(linha: number, lista: ReferenciaContexto | AcessoPossessivo, campo: string | undefined, decrescente: boolean) {
        super(linha);
        this.lista = lista;
        this.campo = campo;
        this.decrescente = decrescente;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoClassifique(this);
    }
}

/**
 * Divide uma lista encadeada ou um texto em partes.
 *
 * - "Subdivida os elementos em uns elementos anteriores e uns elementos posteriores."
 *   passa a primeira metade dos itens para a primeira lista e o restante para a segunda;
 *   com "sob o elemento", a segunda lista começa nesse item. A lista original fica vazia.
 * - "Subdivida a string em um subtexto anterior e um subtexto posterior usando ",".":
 *   o texto antes e depois da primeira ocorrência do separador. Sem o separador,
 *   o texto inteiro vai para a primeira parte.
 * - "Subdivida a string em uns conjuntos de texto usando ",".": um item para cada parte
 *   do texto, em uma lista cujos itens têm um único campo.
 */
export class Subdivida extends Declaracao {
    origem: Construto;
    alvos: (ReferenciaContexto | AcessoPossessivo)[];
    sob?: Construto;
    separador?: Construto;

    constructor(
        linha: number,
        origem: Construto,
        alvos: (ReferenciaContexto | AcessoPossessivo)[],
        sob?: Construto,
        separador?: Construto
    ) {
        super(linha);
        this.origem = origem;
        this.alvos = alvos;
        this.sob = sob;
        this.separador = separador;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoSubdivida(this);
    }
}

/**
 * O contrário de "Acrescente": põe um item no início de uma lista encadeada,
 * "Anteponha o vértice aos vértices.", todos os itens de outra lista, na mesma ordem,
 * "Anteponha os vértices novos aos vértices.", ou um texto no início de outro,
 * "Anteponha "-" para a string."
 */
export class Anteponha extends Declaracao {
    valor: Construto;
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, valor: Construto, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.valor = valor;
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAnteponha(this);
    }
}
