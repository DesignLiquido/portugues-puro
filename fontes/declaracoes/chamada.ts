import { Construto } from "../construtos/construto";
import { ChamadaCanonicaInterface } from "../interfaces/chamada-canonica-interface";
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
     * Chamada canônica preenchida quando a invocação resolve inequivocamente
     * para uma única rotina (ou após a resolução semântica de tipos).
     */
    chamadaCanonica?: ChamadaCanonicaInterface;
    /**
     * O comando da linguagem que a mesma frase expressa, se houver. É executado
     * quando nenhuma rotina aceita os tipos dos argumentos.
     */
    alternativa?: Declaracao;

    constructor(linha: number, candidatos: CandidatoChamada[]) {
        super(linha);
        this.candidatos = candidatos;
        if (candidatos.length === 1 && candidatos[0].cabecalho.rotina.id) {
            this.chamadaCanonica = {
                rotinaId: candidatos[0].cabecalho.rotina.id,
                cabecalho: candidatos[0].cabecalho,
                argumentos: candidatos[0].argumentos
            };
        }
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoChamada(this);
    }
}
