import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Binario } from "../construtos/binario";
import { ChamadaDecisor } from "../construtos/chamada-decisor";
import { Condicao } from "../construtos/condicao";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Unario } from "../construtos/unario";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Chamada } from "../declaracoes/chamada";
import { Converta } from "../declaracoes/converta";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Destrua } from "../declaracoes/destrua";
import { Diga } from "../declaracoes/diga";
import { Encontre } from "../declaracoes/encontre";
import { AltereLetras } from "../declaracoes/altere-letras";
import { Substitua } from "../declaracoes/substitua";
import { Apare } from "../declaracoes/apare";
import { RemovaAspas } from "../declaracoes/remova-aspas";
import { Cite } from "../declaracoes/cite";
import { Global } from "../declaracoes/global";
import { Escreva } from "../declaracoes/escreva";
import { Esvazie } from "../declaracoes/esvazie";
import { Estrutura } from "../declaracoes/estrutura";
import { Acrescente, Anteponha, Classifique, Crie, Insira, Obtenha, Remova, Subdivida } from "../declaracoes/listas";
import { Limpe } from "../declaracoes/limpe";
import { Permute } from "../declaracoes/permute";
import { Preserve } from "../declaracoes/preserve";
import { OperacaoAritmetica } from "../declaracoes/operacao-aritmetica";
import { DefinicaoRotina } from "../declaracoes/rotina";
import { Se } from "../declaracoes/se";

/**
 * A interface VisitanteComumInterface é implementada por classes que desejam visitar os construtos e declarações.
 * Os métodos visitar[..]() recebe muma declaração como argumento e devolvem um valor qualquer.
 */
export interface VisitanteComumInterface {
    visitarDeclaracaoAcrescente(declaracao: Acrescente): Promise<any>;
    visitarDeclaracaoAnteponha(declaracao: Anteponha): Promise<any>;
    visitarDeclaracaoAtribua(declaracao: Atribua): Promise<any>;
    visitarDeclaracaoAxioma(declaracao: Axioma): Promise<any>;
    visitarDeclaracaoChamada(declaracao: Chamada): Promise<any>;
    visitarDeclaracaoClassifique(declaracao: Classifique): Promise<any>;
    visitarDeclaracaoConverta(declaracao: Converta): Promise<any>;
    visitarDeclaracaoCrie(declaracao: Crie): Promise<any>;
    visitarDeclaracaoDestrua(declaracao: Destrua): Promise<any>;
    visitarDeclaracaoDiga(declaracao: Diga): Promise<any>;
    visitarDeclaracaoEncontre(declaracao: Encontre): Promise<any>;
    visitarDeclaracaoAltereLetras(declaracao: AltereLetras): Promise<any>;
    visitarDeclaracaoSubstitua(declaracao: Substitua): Promise<any>;
    visitarDeclaracaoApare(declaracao: Apare): Promise<any>;
    visitarDeclaracaoRemovaAspas(declaracao: RemovaAspas): Promise<any>;
    visitarDeclaracaoCite(declaracao: Cite): Promise<any>;
    visitarDeclaracaoGlobal(declaracao: Global): Promise<any>;
    visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any>;
    visitarDeclaracaoEsvazie(declaracao: Esvazie): Promise<any>;
    visitarDeclaracaoEstrutura(declaracao: Estrutura): Promise<any>;
    visitarDeclaracaoObtenha(declaracao: Obtenha): Promise<any>;
    visitarDeclaracaoLimpe(declaracao: Limpe): Promise<any>;
    visitarDeclaracaoOperacaoAritmetica(declaracao: OperacaoAritmetica): Promise<any>;
    visitarDeclaracaoInsira(declaracao: Insira): Promise<any>;
    visitarDeclaracaoItere(declaracao: Itere): Promise<any>;
    visitarDeclaracaoPare(declaracao: Pare): Promise<any>;
    visitarDeclaracaoPermute(declaracao: Permute): Promise<any>;
    visitarDeclaracaoPreserve(declaracao: Preserve): Promise<any>;
    visitarDeclaracaoReitere(declaracao: Reitere): Promise<any>;
    visitarDeclaracaoRemova(declaracao: Remova): Promise<any>;
    visitarDeclaracaoRetorne(declaracao: Retorne): Promise<any>;
    visitarDeclaracaoRotina(declaracao: DefinicaoRotina): Promise<any>;
    visitarDeclaracaoSubdivida(declaracao: Subdivida): Promise<any>;
    visitarDeclaracaoSe(declaracao: Se): Promise<any>;
    visitarExpressaoAcessoPossessivo(expressao: AcessoPossessivo): Promise<any>;
    visitarExpressaoBinario(expressao: Binario): Promise<any>;
    visitarExpressaoChamadaDecisor(expressao: ChamadaDecisor): Promise<any>;
    visitarExpressaoCondicao(expressao: Condicao): Promise<any>;
    visitarExpressaoLiteral(expressao: Literal): Promise<any>;
    visitarExpressaoReferenciaContexto(expressao: ReferenciaContexto): Promise<any>;
    visitarExpressaoUnario(expressao: Unario): Promise<any>;
}
