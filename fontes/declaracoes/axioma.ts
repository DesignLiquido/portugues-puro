import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Define um tipo derivado de outro tipo.
 * Ex.: "Uma contagem é um número." -> nome "contagem", nomeBase "número".
 */
export class Axioma extends Declaracao {
    nome: string;
    nomeBase: string;

    constructor(linha: number, nome: string, nomeBase: string) {
        super(linha);
        this.nome = nome;
        this.nomeBase = nomeBase;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAxioma(this);
    }
}
