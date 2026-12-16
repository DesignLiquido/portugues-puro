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
    /**
     * Campos marcados com "(referência)" apontam para outra estrutura em vez de contê-la:
     * começam inexistentes, guardam a própria estrutura atribuída (e não uma cópia)
     * e não são copiados junto com a estrutura dona.
     * Ex.: "Um nó é uma estrutura com um valor e um próximo nó (referência)."
     */
    referencia?: boolean;
    /**
     * Campo sobreposto a outro: outro nome para o mesmo valor, sem espaço próprio.
     * Ex.: "Um número denominado número de cima sob o numerador" -> "numerador".
     */
    sob?: string;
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
