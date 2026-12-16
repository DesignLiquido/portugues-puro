import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Define um tipo derivado de outro tipo.
 * Ex.: "Uma contagem é um número." -> nome "contagem", nomeBase "número".
 *
 * Também define unidades de medida, com a escala em relação à unidade de base:
 * "Um quadrado são 1440 unidades numéricas." -> nome "quadrado", nomeBase "unidades numéricas", escala 1440.
 *
 * E tipos que apontam para outros:
 * "Um caractere inicial é um ponteiro para um byte." -> nome "caractere inicial", nomeBase "ponteiro", apontaPara "byte".
 */
export class Axioma extends Declaracao {
    nome: string;
    nomeBase: string;
    /** Se o tipo é feminino, pelo artigo da definição: "Uma contagem é um número." */
    feminino: boolean;
    /** Em unidades de medida, quantas unidades do tipo base valem uma deste tipo. */
    escala?: number;
    /** Em ponteiros, o tipo apontado: "Um endereço de byte é um ponteiro para um byte." -> "byte". */
    apontaPara?: string;

    constructor(linha: number, nome: string, nomeBase: string, feminino = false, escala?: number, apontaPara?: string) {
        super(linha);
        this.nome = nome;
        this.nomeBase = nomeBase;
        this.feminino = feminino;
        this.escala = escala;
        this.apontaPara = apontaPara;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAxioma(this);
    }
}
