import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Condicao } from "../construtos/condicao";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Escreva } from "../declaracoes/escreva";
import { Estrutura } from "../declaracoes/estrutura";
import { Se } from "../declaracoes/se";

/**
 * A interface VisitanteComumInterface é implementada por classes que desejam visitar os construtos e declarações.
 * Os métodos visitar[..]() recebe muma declaração como argumento e devolvem um valor qualquer.
 */
export interface VisitanteComumInterface {
    visitarDeclaracaoAtribua(declaracao: Atribua): Promise<any>;
    visitarDeclaracaoAxioma(declaracao: Axioma): Promise<any>;
    visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any>;
    visitarDeclaracaoEstrutura(declaracao: Estrutura): Promise<any>;
    visitarDeclaracaoItere(declaracao: Itere): Promise<any>;
    visitarDeclaracaoPare(declaracao: Pare): Promise<any>;
    visitarDeclaracaoReitere(declaracao: Reitere): Promise<any>;
    visitarDeclaracaoRetorne(declaracao: Retorne): Promise<any>;
    visitarDeclaracaoSe(declaracao: Se): Promise<any>;
    visitarExpressaoAcessoPossessivo(expressao: AcessoPossessivo): Promise<any>;
    visitarExpressaoCondicao(expressao: Condicao): Promise<any>;
    visitarExpressaoLiteral(expressao: Literal): Promise<any>;
    visitarExpressaoReferenciaContexto(expressao: ReferenciaContexto): Promise<any>;
}
