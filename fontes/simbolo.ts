export class Simbolo {
    lexema: string;
    tipo: string;
    literal: any;
    linha: number;
    /** Coluna em que o símbolo começa, a partir de 0. Usada para reconhecer o corpo indentado de rotinas. */
    coluna: number;

    constructor(tipo: string, lexema: string, literal: any, linha: number, coluna: number = 0) {
        this.tipo = tipo;
        this.lexema = lexema;
        this.literal = literal;
        this.linha = linha;
        this.coluna = coluna;
    }

    paraTexto(): string {
        return this.tipo + ' ' + this.lexema + ' ' + this.literal;
    }
}
