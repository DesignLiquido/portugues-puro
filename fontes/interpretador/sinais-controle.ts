/**
 * Sinais lançados pelas declarações de controle de fluxo e tratados pelo
 * interpretador ao percorrer a sequência de declarações do escopo.
 * Não são erros: por isso não estendem `Error`.
 */
export class SinalReitere {}

export class SinalPare {}

export class SinalRetorne {}

/** Lançado por "Diga sim." e "Diga não." para encerrar uma função com a sua decisão. */
export class SinalDiga {
    valor: boolean;

    constructor(valor: boolean) {
        this.valor = valor;
    }
}
