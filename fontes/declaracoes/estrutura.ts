import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";
import { CampoEstrutura } from "../interfaces/campo-estrutura";

/**
 * Define um tipo composto por campos.
 * Ex.: "Uma caixa é uma estrutura com uma largura e uma altura."
 */
export class Estrutura extends Declaracao {
    nome: string;
    /** "estrutura", ou o tipo de que esta estrutura deriva (ex.: "lista"). */
    nomeBase: string;
    campos: CampoEstrutura[];
    /** Se o tipo é feminino, pelo artigo da definição: "Uma caixa é uma estrutura com ..." */
    feminino: boolean;

    constructor(linha: number, nome: string, nomeBase: string, campos: CampoEstrutura[], feminino = false) {
        super(linha);
        this.nome = nome;
        this.nomeBase = nomeBase;
        this.campos = campos;
        this.feminino = feminino;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoEstrutura(this);
    }
}
