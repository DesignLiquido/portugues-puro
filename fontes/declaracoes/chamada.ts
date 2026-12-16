import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";
import { Cabecalho } from "./rotina";

/**
 * Uma rotina que corresponde à frase da chamada, com os argumentos
 * na mesma ordem dos parâmetros do cabeçalho.
 */
export interface CandidatoChamada {
    cabecalho: Cabecalho;
    argumentos: Construto[];
}

/**
 * Uma chamada de rotina: "Delimite o número para 1 e a contagem."
 *
 * Mais de uma rotina pode corresponder à mesma frase (por exemplo,
 * "acrescente um número para uma string" e "acrescente um byte para uma string").
 * A escolha final é feita durante a execução, pelos tipos dos valores.
 */
export class Chamada extends Declaracao {
    candidatos: CandidatoChamada[];
    /**
     * O comando da linguagem que a mesma frase expressa, se houver. É executado
     * quando nenhuma rotina aceita os tipos dos argumentos.
     */
    alternativa?: Declaracao;

    constructor(linha: number, candidatos: CandidatoChamada[]) {
        super(linha);
        this.candidatos = candidatos;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoChamada(this);
    }
}
