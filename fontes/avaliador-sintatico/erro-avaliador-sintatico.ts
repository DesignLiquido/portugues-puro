import { Simbolo } from "../simbolo";

export class ErroAvaliadorSintatico extends Error {
    simbolo: Simbolo | undefined;

    constructor(simbolo: Simbolo | undefined, mensagem: string) {
        super(mensagem);
        this.simbolo = simbolo;
        Object.setPrototypeOf(this, ErroAvaliadorSintatico.prototype);
    }
}
