import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Declaracao } from "../declaracoes/declaracao";
import { Escreva } from "../declaracoes/escreva";
import { Estrutura } from "../declaracoes/estrutura";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { ErroEmTempoDeExecucao } from "./erro-em-tempo-de-execucao";
import { ErroInterpretador } from "./erro-interpretador";
import { EscopoExecucao } from "./escopo-execucao";
import { EspacoVariaveis } from "./espaco-variaveis";
import { PilhaEscoposExecucao } from "./pilha-escopos-execucao";
import { RegistroTipos } from "./registro-tipos";
import { Conceito } from "./conceito";

export class Interpretador implements VisitanteComumInterface {
    erros: ErroInterpretador[];
    pilhaEscoposExecucao: PilhaEscoposExecucao;
    funcaoDeRetorno: Function = null;
    resultadoInterpretador: Array<string> = [];
    tipos: RegistroTipos;

    constructor(funcaoDeRetorno: Function = null) {
        this.erros = [];
        this.tipos = new RegistroTipos();
        this.resultadoInterpretador = [];
        this.pilhaEscoposExecucao = new PilhaEscoposExecucao();
        this.funcaoDeRetorno = funcaoDeRetorno || console.log;

        const escopoExecucao: EscopoExecucao = {
            declaracoes: [],
            declaracaoAtual: 0,
            espacoVariaveis: new EspacoVariaveis(),
            contexto: {},
            finalizado: false,
            tipo: 'outro',
            emLacoRepeticao: false
        };
        this.pilhaEscoposExecucao.empilhar(escopoExecucao);
    }

    async avaliar(expressao: Construto | Declaracao): Promise<any> {
        // Descomente o código abaixo quando precisar detectar expressões undefined ou nulas.
        // Por algum motivo o depurador do VSCode não funciona direito aqui
        // com breakpoint condicional.
        /* if (expressao === null || expressao === undefined) {
            console.log('Aqui');
        } */

        return await expressao.aceitar(this); // Retorna o valor da expressão.
    }

    private async avaliarArgumentosEscreva(argumentos: Construto[]): Promise<string> {
        let formatoTexto: string = '';

        for (const argumento of argumentos) {
            const valor = await this.avaliar(argumento); // Avalia o argumento.
            formatoTexto += `${this.paraTexto(valor)} `; // Converte o valor do argumento para texto e concatena com o formato.
        }

        return formatoTexto.trimEnd();
    }

    /**
     * Registra no interpretador o tipo definido por um axioma ou por uma estrutura.
     */
    private registrarTipo(declaracao: Axioma | Estrutura): void {
        if (declaracao instanceof Estrutura) {
            this.tipos.definir({ nome: declaracao.nome, base: declaracao.nomeBase, campos: declaracao.campos });
            return;
        }

        this.tipos.definir({ nome: declaracao.nome, base: declaracao.nomeBase });
    }

    /**
     * Cópia profunda de valores, para que atribuir uma estrutura a outra
     * não faça as duas compartilharem os mesmos campos.
     */
    private clonarValor(valor: any): any {
        if (Array.isArray(valor)) return valor.map(item => this.clonarValor(item));
        if (valor !== null && typeof valor === 'object' && !(valor instanceof Date)) {
            const copia: { [chave: string]: any } = {};
            for (const chave of Object.keys(valor)) {
                copia[chave] = this.clonarValor(valor[chave]);
            }
            return copia;
        }

        return valor;
    }

    /**
     * Obtém um conceito do contexto. Se o conceito ainda não existir, ele é criado
     * com o valor inicial do seu tipo, que é deduzido a partir do nome
     * ("o número" -> 0, "a caixa" -> uma caixa com campos iniciais).
     */
    private resolverConceito(referencia: ReferenciaContexto): Conceito {
        const existente = this.pilhaEscoposExecucao.obterConceitoEmContexto(referencia.nome);
        if (existente) return existente;

        const tipo = this.tipos.resolverPorPrefixo(referencia.tipoDeclarado ?? referencia.nome);
        const conceito: Conceito = {
            nome: referencia.nome,
            valor: tipo ? this.tipos.valorPadrao(tipo.nome) : undefined,
            tipo: tipo?.nome
        };

        this.pilhaEscoposExecucao.topoDaPilha().contexto[referencia.nome] = conceito;
        return conceito;
    }

    private nomeParaMensagem(expressao: ReferenciaContexto | AcessoPossessivo): string {
        return expressao instanceof ReferenciaContexto ? expressao.nome : expressao.campo;
    }

    /**
     * Avalia o dono de um acesso possessivo, garantindo que ele seja uma estrutura
     * que possui o campo acessado.
     */
    private async avaliarDonoDoCampo(expressao: AcessoPossessivo): Promise<{ [campo: string]: any }> {
        const dono = await this.avaliar(expressao.dono);
        const nomeDono = this.nomeParaMensagem(expressao.dono);

        if (dono === null || typeof dono !== 'object' || Array.isArray(dono)) {
            throw new ErroEmTempoDeExecucao(
                expressao.simbolosCampo[0],
                `"${nomeDono}" não é uma estrutura, então não possui o campo "${expressao.campo}".`,
                expressao.linha
            );
        }

        if (!Object.prototype.hasOwnProperty.call(dono, expressao.campo)) {
            throw new ErroEmTempoDeExecucao(
                expressao.simbolosCampo[0],
                `"${nomeDono}" não possui o campo "${expressao.campo}".`,
                expressao.linha
            );
        }

        return dono;
    }

    async visitarDeclaracaoAtribua(declaracao: Atribua): Promise<any> {
        const valorResolvido = this.clonarValor(await this.avaliar(declaracao.valor));
        if (declaracao.nome) { // Se a declaração tiver um nome ao invés de um valor literal, 
            this.pilhaEscoposExecucao.atribuirVariavel(declaracao.nome, valorResolvido); // atribui o valor à variável.
            return valorResolvido;
        }

        const alvo = declaracao.conceitoAlvo;
        if (alvo instanceof AcessoPossessivo) { // Ex.: Atribua 10 para a largura desta caixa.
            const dono = await this.avaliarDonoDoCampo(alvo);
            dono[alvo.campo] = valorResolvido;
            return valorResolvido;
        }

        if (alvo instanceof ReferenciaContexto) { // Ex.: Atribua 10 para um número.
            const conceito = this.resolverConceito(alvo);
            conceito.valor = valorResolvido;
            return valorResolvido;
        }

        throw new ErroEmTempoDeExecucao(undefined, 'Alvo de atribuição inválido.', declaracao.linha);
    }

    async visitarDeclaracaoAxioma(declaracao: Axioma): Promise<any> {
        this.registrarTipo(declaracao);
        return null;
    }

    async visitarDeclaracaoEstrutura(declaracao: Estrutura): Promise<any> {
        this.registrarTipo(declaracao);
        return null;
    }

    async visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any> {
        try {
            const formatoTexto: string = await this.avaliarArgumentosEscreva(declaracao.argumentos);
            this.funcaoDeRetorno(formatoTexto);
            return null;
        } catch (erro: any) {
            this.erros.push({
                erroInterno: erro,
                linha: declaracao.linha
            });
        }
    }

    visitarExpressaoLiteral(expressao: Literal): Promise<any> {
        return Promise.resolve(expressao.valor);
    }

    async visitarExpressaoAcessoPossessivo(expressao: AcessoPossessivo): Promise<any> {
        const dono = await this.avaliarDonoDoCampo(expressao);
        return dono[expressao.campo];
    }

    visitarExpressaoReferenciaContexto(expressao: ReferenciaContexto): Promise<any> {
        return Promise.resolve(this.resolverConceito(expressao).valor);
    }

    private paraTexto(objeto: any): any {
        if (objeto === null || objeto === undefined) return 'nulo';
        if (typeof objeto === 'boolean') {
            return objeto ? 'verdadeiro' : 'falso';
        }

        if (objeto instanceof Date) {
            const formato = Intl.DateTimeFormat('pt', {
                dateStyle: 'full',
                timeStyle: 'full',
            });
            return formato.format(objeto);
        }

        if (Array.isArray(objeto)) return objeto;
        if (typeof objeto === 'object') return JSON.stringify(objeto);

        return objeto.toString();
    }

    private async executar(declaracao: Declaracao, mostrarResultado = false): Promise<any> {
        const resultado: any = await declaracao.aceitar(this);
        if (mostrarResultado) {
            this.funcaoDeRetorno(this.paraTexto(resultado));
        }
        if (resultado || typeof resultado === 'boolean') {
            this.resultadoInterpretador.push(this.paraTexto(resultado));
        }
        return resultado;
    }

    private async executarUltimoEscopo(manterEspacosVariaveis = false): Promise<any> {
        const ultimoEscopo = this.pilhaEscoposExecucao.topoDaPilha();
        try {
            let retornoExecucao: any;
            for (
                ;
                ultimoEscopo.declaracaoAtual < ultimoEscopo.declaracoes.length;
                ultimoEscopo.declaracaoAtual++
            ) {
                retornoExecucao = await this.executar(ultimoEscopo.declaracoes[ultimoEscopo.declaracaoAtual]);
            }

            return retornoExecucao;
        } catch (erro: any) {
            const declaracaoAtual = ultimoEscopo.declaracoes[ultimoEscopo.declaracaoAtual];
            this.erros.push({
                erroInterno: erro,
                linha: declaracaoAtual.linha
            });
            return Promise.reject(erro);
        } finally {
            this.pilhaEscoposExecucao.removerUltimo();
            const escopoAnterior = this.pilhaEscoposExecucao.topoDaPilha();

            if (manterEspacosVariaveis) {
                escopoAnterior.espacoVariaveis.valores = Object.assign(
                    escopoAnterior.espacoVariaveis.valores,
                    ultimoEscopo.espacoVariaveis.valores
                );
            }
        }
    }

    async interpretar(declaracoes: Declaracao[]): Promise<any> {
        this.erros = [];

        // Tipos podem ser usados antes de serem definidos, como em uma conversa
        // em que um termo é explicado depois de mencionado. Por isso todos os
        // axiomas e estruturas são registrados antes da execução.
        for (const declaracao of declaracoes) {
            if (declaracao instanceof Axioma || declaracao instanceof Estrutura) {
                this.registrarTipo(declaracao);
            }
        }

        const escopoExecucao: EscopoExecucao = {
            declaracoes: declaracoes,
            declaracaoAtual: 0,
            espacoVariaveis: new EspacoVariaveis(),
            contexto: {},
            finalizado: false,
            tipo: 'outro',
            emLacoRepeticao: false
        };

        this.pilhaEscoposExecucao.empilhar(escopoExecucao);

        try {
            const retornoOuErro = await this.executarUltimoEscopo();
            if (retornoOuErro instanceof ErroEmTempoDeExecucao) {
                this.erros.push(retornoOuErro);
            }
        } catch (erro: any) {
            this.erros.push({
                erroInterno: erro,
                linha: -1,
                hashArquivo: -1,
            });
        }
    }
}
