import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

export interface CampoEstrutura {
    /** Nome do campo, em minúsculas. Ex.: "coordenada x". */
    nome: string;
    /**
     * Tipo declarado com "denominado(a)". Ex.: "Uma word denominada Signature" -> "word".
     * Quando ausente, o tipo é deduzido a partir do nome do campo.
     */
    tipo?: string;
    /** Quantidade, quando o campo começa por um número. Ex.: "8 bytes denominados Reservados" -> 8. */
    quantidade?: number;
}

/**
 * Define um tipo composto por campos.
 * Ex.: "Uma caixa é uma estrutura com uma largura e uma altura."
 */
export class Estrutura extends Declaracao {
    nome: string;
    /** "estrutura", ou o tipo de que esta estrutura deriva (ex.: "lista"). */
    nomeBase: string;
    campos: CampoEstrutura[];

    constructor(linha: number, nome: string, nomeBase: string, campos: CampoEstrutura[]) {
        super(linha);
        this.nome = nome;
        this.nomeBase = nomeBase;
        this.campos = campos;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoEstrutura(this);
    }
}
