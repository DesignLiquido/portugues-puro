import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Escreva } from "../declaracoes/escreva";
import { Estrutura } from "../declaracoes/estrutura";

/**
 * A interface VisitanteComumInterface é implementada por classes que desejam visitar os construtos e declarações.
 * Os métodos visitar[..]() recebe muma declaração como argumento e devolvem um valor qualquer.
 */
export interface VisitanteComumInterface {
    visitarDeclaracaoAtribua(declaracao: Atribua): Promise<any>;
    visitarDeclaracaoAxioma(declaracao: Axioma): Promise<any>;
    visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any>;
    visitarDeclaracaoEstrutura(declaracao: Estrutura): Promise<any>;
    visitarExpressaoAcessoPossessivo(expressao: AcessoPossessivo): Promise<any>;
    visitarExpressaoLiteral(expressao: Literal): Promise<any>;
    visitarExpressaoReferenciaContexto(expressao: ReferenciaContexto): Promise<any>;
}
