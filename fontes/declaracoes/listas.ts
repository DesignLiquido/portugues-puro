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
