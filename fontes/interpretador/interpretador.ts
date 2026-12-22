import tiposDeSimbolos from "../tipos-de-simbolos";
import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Binario } from "../construtos/binario";
import { ChamadaDecisor } from "../construtos/chamada-decisor";
import { Condicao } from "../construtos/condicao";
import { Construto } from "../construtos/construto";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Unario } from "../construtos/unario";
import { QuantidadeComUnidade } from "../construtos/quantidade-com-unidade";
import { FracaoLiteral } from "../construtos/fracao-literal";
import { TalComo } from "../construtos/tal-como";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Chamada } from "../declaracoes/chamada";
import { CandidatoChamada } from "../interfaces/candidato-chamada";
import { Cabecalho } from "../interfaces/cabecalho";
import { Converta } from "../declaracoes/converta";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Declaracao } from "../declaracoes/declaracao";
import { Diga } from "../declaracoes/diga";
import { Escreva } from "../declaracoes/escreva";
import { Esvazie } from "../declaracoes/esvazie";
import { Encontre } from "../declaracoes/encontre";
import { AltereLetras } from "../declaracoes/altere-letras";
import { Substitua } from "../declaracoes/substitua";
import { Apare } from "../declaracoes/apare";
import { RemovaAspas } from "../declaracoes/remova-aspas";
import { Cite } from "../declaracoes/cite";
import { Processe } from "../declaracoes/processe";
import { Decodifique } from "../declaracoes/decodifique";
import { OpcoesInterpretador } from "../interfaces/opcoes-interpretador";
import { chaveFuncaoExterna, FuncaoExterna, funcoesExternasPadrao } from "./funcoes-externas";
import { Global } from "../declaracoes/global";
import { caracteresNomeados } from "./caracteres-nomeados";
import { Limpe } from "../declaracoes/limpe";
import { Destrua } from "../declaracoes/destrua";
import { Permute } from "../declaracoes/permute";
import { Preserve } from "../declaracoes/preserve";
import { Estrutura } from "../declaracoes/estrutura";
import { CampoEstrutura } from "../interfaces/campo-estrutura";
import { Acrescente, Anteponha, Classifique, Crie, Insira, Obtenha, Remova, Subdivida } from "../declaracoes/listas";
import { OperacaoAritmetica } from "../declaracoes/operacao-aritmetica";
import { DefinicaoRotina } from "../declaracoes/rotina";
import { Se } from "../declaracoes/se";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { ErroEmTempoDeExecucao } from "./erros/erro-em-tempo-de-execucao";
import { ErroInterpretador } from "../interfaces/erro-interpretador";
import { EscopoExecucao } from "../interfaces/escopo-execucao";
import { EspacoVariaveis } from "./espaco-variaveis";
import { PilhaEscoposExecucao } from "./pilha-escopos-execucao";
import { DESTRUIDO, LISTA_DONA, RegistroTipos, TIPO_ESTRUTURA, alternativasDoCampo } from "./registro-tipos";
import { Conceito } from "./conceito";
import { SinalDiga, SinalPare, SinalReitere, SinalRetorne } from "./sinais-controle";

/**
 * Prepara um texto para comparação: em minúsculas e, se pedido, sem acentos.
 * Cada caractere vira exatamente um caractere, para que as posições continuem valendo no texto original.
 */
/** A distância de um parâmetro de tipo desconhecido, maior que qualquer cadeia de tipos base. */
const PROFUNDIDADE_DESCONHECIDA = 1000;

export function textoComparavel(texto: string, semAcentos: boolean): string {
    let resultado = '';
    for (const caractere of texto.split('')) {
        let convertido = caractere.toLowerCase();
        if (semAcentos) convertido = convertido.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        resultado += convertido.length === 1 ? convertido : caractere;
    }
    return resultado;
}

/** Tipos com valores próprios do interpretador, que o programa não redefine. */
const tiposEmbutidos = ['número', 'byte', 'string', 'texto', 'caractere', 'sinalizador', 'estrutura', 'lista', 'listas'];

export class Interpretador implements VisitanteComumInterface {
    erros: ErroInterpretador[];
    pilhaEscoposExecucao: PilhaEscoposExecucao;
    funcaoDeRetorno: Function;
    resultadoInterpretador: Array<string> = [];
    tipos: RegistroTipos;
    /**
     * Quantas vezes "Reitere" pode ser executado em uma mesma interpretação.
     * Protege contra laços infinitos, que travariam o navegador.
     */
    limiteRepeticoes: number = 1_000_000;
    private repeticoesExecutadas: number = 0;
    /**
     * Quantas rotinas podem estar em execução ao mesmo tempo, umas chamando as outras.
     * Protege contra recursões infinitas.
     */
    limiteChamadasAninhadas: number = 1_000;
    private chamadasAninhadas: number = 0;
    /** As rotinas do programa em interpretação. "Junto com" procura entre elas as conversões para texto. */
    private rotinasDoPrograma: DefinicaoRotina[] = [];
    /**
     * As funções de bibliotecas do sistema que "Processe" pode chamar, pela chave de
     * `chaveFuncaoExterna`: "kernel32.dll/MulDiv". Quem usa o interpretador pode acrescentar outras.
     */
    funcoesExternas: Map<string, FuncaoExterna> = funcoesExternasPadrao();
    private codificacao: 'utf-8' | 'windows-1252';

    constructor(funcaoDeRetorno?: Function, opcoes?: OpcoesInterpretador) {
        this.erros = [];
        this.tipos = new RegistroTipos();
        this.resultadoInterpretador = [];
        this.pilhaEscoposExecucao = new PilhaEscoposExecucao();
        this.funcaoDeRetorno = funcaoDeRetorno || console.log;
        this.codificacao = opcoes?.codificacao ?? 'windows-1252';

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
            this.exigirNaoDestruido(valor, argumento, 'escreva');
            formatoTexto += `${this.paraTexto(valor)} `; // Converte o valor do argumento para texto e concatena com o formato.
        }

        return formatoTexto.trimEnd();
    }

    /**
     * Registra no interpretador o tipo definido por um axioma ou por uma estrutura.
     */
    private registrarTipo(declaracao: Axioma | Estrutura): void {
        // A biblioteca original descreve o leiaute em memória dos tipos embutidos ("Um número é uma
        // estrutura com 4 bytes", "Uma lista é um ponteiro"). Aqui eles têm valores próprios, que não mudam.
        if (tiposEmbutidos.includes(declaracao.nome.toLowerCase())) return;

        if (declaracao.nomeBase === 'lista') {
            this.tipos.definirItemDeLista(declaracao.nome, declaracao instanceof Estrutura ? declaracao.campos : [], declaracao.feminino);
            return;
        }

        if (declaracao instanceof Estrutura) {
            this.tipos.definir({
                nome: declaracao.nome,
                base: declaracao.nomeBase,
                campos: this.camposComHeranca(declaracao.nomeBase, declaracao.campos),
                feminino: declaracao.feminino,
            });
            this.definirListasSeForItem(declaracao.nome);
            return;
        }

        this.tipos.definir({
            nome: declaracao.nome,
            base: declaracao.nomeBase,
            feminino: declaracao.feminino,
            escala: declaracao.escala,
            apontaPara: declaracao.apontaPara,
        });
        this.definirListasSeForItem(declaracao.nome);
    }

    /**
     * Um tipo derivado de um item de lista também tem as suas listas encadeadas:
     * "Um valor literal é uma variável." define "uns valores literais".
     * @param nome O nome do tipo recém-definido.
     */
    private definirListasSeForItem(nome: string): void {
        if (this.tipos.derivaDe(nome, 'lista') && !this.tipos.derivaDe(nome, 'listas')) {
            this.tipos.definirListasDoItem(nome);
        }
    }

    /**
     * Os campos de uma estrutura derivada de outra ("Uma caixa colorida é uma caixa com uma cor."):
     * os do tipo base, na ordem dele, seguidos dos novos. Um campo declarado com o nome de um campo
     * do tipo base fica na posição dele, com a nova declaração.
     *
     * A estrutura é uma sobreposição, como no compilador original, e fica só com os seus campos, quando
     * o tipo base tem dois campos ou mais e os primeiros campos declarados correspondem, um a um, aos
     * tipos deles, com outros nomes: "Uma localização é um par de números com uma coordenada X e uma
     * coordenada Y." dá novos nomes aos dois números. Com um campo só, não há como distinguir um novo
     * nome de um campo novo, e o campo é tido como novo.
     *
     * Campos com os nomes dos campos do tipo base os redeclaram, então "Uma caixa arredondada é uma
     * caixa com ...", que repete os campos da caixa e acrescenta o raio, também funciona.
     * @param nomeBase O tipo base da estrutura, que pode ser outro tipo derivado.
     * @param proprios Os campos declarados na estrutura.
     * @returns Os campos da estrutura, com os do tipo base na ordem deles, seguidos dos novos.
     */
    private camposComHeranca(nomeBase: string, proprios: CampoEstrutura[]): CampoEstrutura[] {
        if (['estrutura', 'lista'].includes(nomeBase)) return proprios;
        const base = this.tipos.resolverPorPrefixo(nomeBase);
        let camposBase = base ? this.tipos.raiz(base.nome)?.campos : undefined;
        if (!base || !camposBase || this.tipos.itemDaLista(base.nome) || this.tipos.derivaDe(base.nome, 'listas')) return proprios;

        // Itens de lista derivados ("Uma tarefa urgente é uma tarefa com uma data.") herdam os campos de
        // dados e mantêm os de encadeamento do item original, que vêm por último, como em "é uma lista".
        const encadeamento = this.tipos.camposDeEncadeamento(base.nome);
        if (encadeamento.size > 0) {
            const camposDeEncadeamento = camposBase.filter(campo => encadeamento.has(campo.nome));
            camposBase = camposBase.filter(campo => !encadeamento.has(campo.nome));
            const proprioSemEncadeamento = proprios.filter(campo => !encadeamento.has(campo.nome));
            return [...this.camposComHerancaDeDados(camposBase, proprioSemEncadeamento), ...camposDeEncadeamento];
        }
        return this.camposComHerancaDeDados(camposBase, proprios);
    }

    /**
     * Retorna os campos de uma estrutura com herança de dados.
     * @param camposBase Os campos do tipo base.
     * @param proprios Os campos declarados na estrutura.
     * @returns Os campos da estrutura, com os do tipo base na ordem deles, seguidos dos novos.
     */
    private camposComHerancaDeDados(camposBase: CampoEstrutura[], proprios: CampoEstrutura[]): CampoEstrutura[] {

        const formato = (campo: CampoEstrutura) => {
            const tipo = this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome);
            return `${tipo ? this.tipos.raiz(tipo.nome)?.nome ?? tipo.nome : campo.tipo ?? campo.nome}×${campo.quantidade ?? 1}`;
        };
        const sobreposicao = camposBase.length >= 2 && proprios.length >= camposBase.length &&
            camposBase.every((campo, posicao) =>
                formato(campo) === formato(proprios[posicao]) && campo.nome !== proprios[posicao].nome);
        if (sobreposicao) return proprios;

        const campos = camposBase.map(campo => proprios.find(proprio => proprio.nome === campo.nome) ?? campo);
        for (const proprio of proprios) {
            if (!camposBase.some(campo => campo.nome === proprio.nome)) campos.push(proprio);
        }
        return campos;
    }

    /**
     * Cópia profunda de valores, para que atribuir uma estrutura a outra
     * não faça as duas compartilharem os mesmos campos.
     * Itens e listas encadeadas não são copiados: são acessados por referência.
     * 
     */
    private clonarValor(valor: any): any {
        if (Array.isArray(valor)) return valor.map(item => this.clonarValor(item));
        if (valor !== null && typeof valor === 'object' && !(valor instanceof Date)) {
            if (this.tipos.ePorReferencia(valor[TIPO_ESTRUTURA])) return valor;
            const copia: { [chave: string]: any } = {};
            const referencias = this.tipos.camposReferencia(valor[TIPO_ESTRUTURA]);
            for (const chave of Object.keys(valor)) {
                // Campos de referência apontam para a mesma estrutura na cópia.
                copia[chave] = referencias.has(chave) ? valor[chave] : this.clonarValor(valor[chave]);
            }
            if (valor[TIPO_ESTRUTURA]) (copia as any)[TIPO_ESTRUTURA] = valor[TIPO_ESTRUTURA];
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
        const existente = this.procurarConceito(referencia);
        if (existente) return existente;

        const tipo = this.tipos.resolverPorPrefixo(referencia.tipoDeclarado ?? referencia.nome);

        // "a quebra de linha", "a vírgula", "o caractere de espaço": caracteres com nome, como na biblioteca
        // original. São conceitos do programa, criados no primeiro uso; nomes definidos pelo programa têm precedência.
        const caractere = caracteresNomeados[referencia.nome];
        if (caractere !== undefined && !referencia.tipoDeclarado && (!tipo || tipo.nome === 'caractere') &&
            referencia.referenciaConceito?.tipo !== tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
            const conceitoDoCaractere: Conceito = { nome: referencia.nome, valor: caractere, tipo: 'caractere' };
            this.pilhaEscoposExecucao.pilha[0].contexto[referencia.nome] = conceitoDoCaractere;
            return conceitoDoCaractere;
        }

        const conceito: Conceito = {
            nome: referencia.nome,
            valor: tipo ? this.tipos.valorPadrao(tipo.nome) : undefined,
            tipo: tipo?.nome
        };

        this.pilhaEscoposExecucao.topoDaPilha().contexto[referencia.nome] = conceito;
        return conceito;
    }

    /**
     * Procura um conceito já existente. Dentro de uma rotina, um nome introduzido por
     * artigo indefinido ("Obtenha UMA forma desde as formas.") é um conceito da própria
     * rotina, mesmo que o programa tenha outro conceito com o mesmo nome.
     */
    private procurarConceito(referencia: ReferenciaContexto): Conceito | undefined {
        const topo = this.pilhaEscoposExecucao.topoDaPilha();
        if (topo.tipo === 'funcao' && referencia.referenciaConceito?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
            return Object.prototype.hasOwnProperty.call(topo.contexto, referencia.nome) ? topo.contexto[referencia.nome] : undefined;
        }

        return this.pilhaEscoposExecucao.obterConceitoEmContexto(referencia.nome);
    }

    private nomeParaMensagem(expressao: ReferenciaContexto | AcessoPossessivo): string {
        return expressao instanceof ReferenciaContexto ? expressao.nome : expressao.campo;
    }

    /**
     * Avalia o dono de um acesso possessivo, garantindo que ele seja uma estrutura
     * que possui o campo acessado.
     */
    private async avaliarDonoDoCampo(expressao: AcessoPossessivo): Promise<any> {
        const dono = await this.avaliar(expressao.dono);
        const nomeDono = this.nomeParaMensagem(expressao.dono);

        if (dono === null || dono === undefined) {
            throw new ErroEmTempoDeExecucao(
                expressao.simbolosCampo[0],
                `"${nomeDono}" é inexistente, então não possui o campo "${expressao.campo}". ` +
                `Atribua uma estrutura a "${nomeDono}" antes de usá-lo.`,
                expressao.linha
            );
        }

        this.exigirNaoDestruido(dono, expressao.dono, `o campo "${expressao.campo}" de`);

        if (typeof dono !== 'object' || Array.isArray(dono)) {
            throw new ErroEmTempoDeExecucao(
                expressao.simbolosCampo[0],
                `"${nomeDono}" não é uma estrutura, então não possui o campo "${expressao.campo}".`,
                expressao.linha
            );
        }

        if (!Object.prototype.hasOwnProperty.call(dono, this.chaveCampo(dono, expressao.campo))) {
            throw new ErroEmTempoDeExecucao(
                expressao.simbolosCampo[0],
                `"${nomeDono}" não possui o campo "${expressao.campo}".` + this.dicaArtigoDepoisDoE(expressao.campo),
                expressao.linha
            );
        }

        return dono;
    }

    /**
     * Um "e" seguido de um nome sem artigo faz parte do nome, como em "preto e branco".
     * Quando um nome assim não é encontrado, provavelmente faltou o artigo que faria do "e"
     * um separador de valores: "a saturação desta cor e tonalidade desta cor".
     * @param nome O nome não encontrado.
     * @returns A dica, começando por espaço, ou um texto vazio se o nome não tem "e".
     */
    private dicaArtigoDepoisDoE(nome: string): string {
        const partes = nome.split(' e ');
        if (partes.length < 2) return '';
        const depoisDoE = partes[1].split(' ')[0];
        return ` Se o "e" separa dois valores, ponha um artigo depois dele: "e a ${depoisDoE}" ou "e o ${depoisDoE}".`;
    }

    /**
     * A chave de um campo em uma estrutura, aceitando as formas alternativas
     * dos campos de listas: "a próxima página" é o campo "próximo página".
     */
    private chaveCampo(dono: any, campo: string): string {
        if (Object.prototype.hasOwnProperty.call(dono, campo)) return campo;
        const alternativa = alternativasDoCampo(campo).find(alternativa => Object.prototype.hasOwnProperty.call(dono, alternativa));
        if (alternativa) return alternativa;

        // Campo sobreposto: "o número de cima desta fração" é o numerador.
        const sobreposto = dono ? this.tipos.campo(dono[TIPO_ESTRUTURA], campo) : undefined;
        if (sobreposto?.sob) {
            const deBaixo = this.tipos.campo(dono[TIPO_ESTRUTURA], sobreposto.sob);
            // Basta a mesma raiz: a tonalidade e a matiz de uma cor são tipos diferentes, ambos números.
            const raizDoCampo = (c: CampoEstrutura) => {
                const tipo = this.tipos.resolverPorPrefixo(c.tipo ?? c.nome);
                return tipo ? (this.tipos.raiz(tipo.nome)?.nome ?? tipo.nome) : undefined;
            };
            if (deBaixo && raizDoCampo(deBaixo) !== raizDoCampo(sobreposto)) {
                throw new ErroEmTempoDeExecucao(
                    undefined,
                    `O campo "${campo}" fica sob "${sobreposto.sob}", que é de outro tipo. ` +
                    `Campos sobrepostos só podem ser usados aqui quando têm a mesma raiz do campo de baixo, como dois números.`
                );
            }
            // Só um nível: um campo sobreposto a outro sobreposto não é seguido, o que evita ciclos.
            return deBaixo?.sob ? sobreposto.sob : this.chaveCampo(dono, sobreposto.sob);
        }

        return campo;
    }

    /**
     * Guarda um valor em um conceito ("o número") ou em um campo ("a largura desta caixa").
     */
    private async atribuirAoAlvo(alvo: Construto, valor: any, linha: number): Promise<void> {
        if (alvo instanceof AcessoPossessivo) { // Ex.: Atribua 10 para a largura desta caixa.
            const dono = await this.avaliarDonoDoCampo(alvo);
            dono[this.chaveCampo(dono, alvo.campo)] = valor;
            return;
        }

        if (alvo instanceof ReferenciaContexto) { // Ex.: Atribua 10 para um número.
            this.resolverConceito(alvo).valor = valor;
            return;
        }

        throw new ErroEmTempoDeExecucao(undefined, 'Alvo de atribuição inválido.', linha);
    }

    /**
     * Verifica se o alvo é um campo marcado com "(referência)" na estrutura dona.
     */
    private async eCampoReferencia(alvo: Construto): Promise<boolean> {
        if (!(alvo instanceof AcessoPossessivo)) return false;
        const dono = await this.avaliarDonoDoCampo(alvo);
        return this.tipos.camposReferencia(dono[TIPO_ESTRUTURA]).has(this.chaveCampo(dono, alvo.campo));
    }

    async visitarDeclaracaoAtribua(declaracao: Atribua): Promise<any> {
        const valorAvaliado = await this.avaliar(declaracao.valor);
        // Campos de referência guardam a própria estrutura; os demais alvos guardam uma cópia.
        const valorResolvido = await this.eCampoReferencia(declaracao.conceitoAlvo)
            ? valorAvaliado
            : await this.ajustarAoAlvo(this.clonarValor(valorAvaliado), declaracao.conceitoAlvo);
        if (declaracao.nome) { // Se a declaração tiver um nome ao invés de um valor literal, 
            this.pilhaEscoposExecucao.atribuirVariavel(declaracao.nome, valorResolvido); // atribui o valor à variável.
            return valorResolvido;
        }

        await this.atribuirAoAlvo(declaracao.conceitoAlvo, valorResolvido, declaracao.linha);
        return valorResolvido;
    }

    /** O tipo de um conceito ou campo que recebe um valor, quando conhecido. */
    private async tipoDoAlvo(alvo: Construto): Promise<string | undefined> {
        if (alvo instanceof ReferenciaContexto) return this.resolverConceito(alvo).tipo;
        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], this.chaveCampo(dono, alvo.campo));
            return campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
        }
        return undefined;
    }

    /**
     * Atribuições entre um tipo de estrutura e o seu tipo base mantêm o tipo do alvo, como na cópia
     * de memória do compilador original, que copia os campos na ordem em que aparecem:
     *
     * - de um tipo derivado para o tipo base, o alvo recebe só os campos que tem:
     *   "Atribua a caixa arredondada para a caixa." copia a largura, mas não o raio;
     * - do tipo base para um tipo derivado, o alvo recebe os campos que o valor tem e conserva os demais:
     *   "Atribua a caixa para a caixa arredondada." copia a largura e mantém o raio.
     *
     * Um campo de tipo incompatível não é copiado: fica com o que o alvo já tinha.
     */
    private async ajustarAoAlvo(valor: any, alvo: Construto): Promise<any> {
        if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return valor;
        const tipoDoValor = valor[TIPO_ESTRUTURA];
        const tipoDestino = await this.tipoDoAlvo(alvo);
        if (!tipoDoValor || !tipoDestino || tipoDoValor === tipoDestino) return valor;
        if (!this.tipos.raiz(tipoDestino)?.campos || this.tipos.ePorReferencia(tipoDestino) || this.tipos.ePorReferencia(tipoDoValor)) return valor;

        if (!this.tipos.derivaDe(tipoDoValor, tipoDestino) && !this.tipos.derivaDe(tipoDestino, tipoDoValor)) return valor;

        const atual = await this.valorDoAlvo(alvo);
        const base = atual !== null && typeof atual === 'object' && atual[TIPO_ESTRUTURA] === tipoDestino ? atual : undefined;
        return this.copiarPorPosicao(valor, tipoDestino, base);
    }

    /** O valor atual de um conceito ou campo, sem alterá-lo. */
    private async valorDoAlvo(alvo: Construto): Promise<any> {
        if (alvo instanceof ReferenciaContexto) return this.resolverConceito(alvo).valor;
        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            return dono[this.chaveCampo(dono, alvo.campo)];
        }
        return undefined;
    }

    /**
     * Uma estrutura do tipo informado, com os campos de um valor copiados na ordem em que aparecem,
     * como a cópia de memória do compilador original. Os campos que sobram, e os que receberiam um
     * valor de tipo incompatível, vêm de `base` (uma cópia dela) ou ficam com o valor inicial.
     */
    private copiarPorPosicao(valor: any, tipoDestino: string, base?: any): any {
        const copia = base ? this.clonarValor(base) : this.tipos.valorPadrao(tipoDestino);
        const camposDoValor = Object.keys(valor);
        Object.keys(copia).forEach((chave, posicao) => {
            if (posicao >= camposDoValor.length) return;
            const campo = this.tipos.campo(tipoDestino, chave);
            const valorDoCampo = valor[camposDoValor[posicao]];
            if (!campo || this.compativel(valorDoCampo, campo.tipo ?? campo.nome)) copia[chave] = valorDoCampo;
        });
        return copia;
    }

    /**
     * Se dois tipos de estrutura são aparentados: um deriva do outro, ou os dois derivam
     * de uma mesma estrutura do programa ("caixa arredondada" e "caixa de texto", ambas caixas).
     */
    private estruturasAparentadas(tipo: string, outroTipo: string): boolean {
        if (this.tipos.derivaDe(tipo, outroTipo) || this.tipos.derivaDe(outroTipo, tipo)) return true;
        const ancestrais = new Set<string>();
        for (let atual = this.tipos.obter(tipo); atual; atual = atual.base ? this.tipos.obter(atual.base) : undefined) {
            if (ancestrais.has(atual.nome)) break;
            ancestrais.add(atual.nome);
        }
        for (let atual = this.tipos.obter(outroTipo), passos = 0; atual && passos < 64; atual = atual.base ? this.tipos.obter(atual.base) : undefined, passos++) {
            if (ancestrais.has(atual.nome) && atual.nome !== 'estrutura' && this.tipos.raiz(atual.nome)?.campos) return true;
        }
        return false;
    }

    /**
     * Descreve um construto em mensagens de erro: "o contador", "a largura desta caixa", "5".
     */
    private descrever(construto: Construto): string {
        if (construto instanceof ReferenciaContexto) return construto.nome;
        if (construto instanceof AcessoPossessivo) return `${construto.campo} de ${this.descrever(construto.dono)}`;
        if (construto instanceof Literal) {
            return typeof construto.valor === 'boolean' ? (construto.valor ? 'sim' : 'não') : String(construto.valor);
        }
        return 'a expressão';
    }

    /**
     * Garante que um valor usado em aritmética é um número.
     */
    private exigirNumero(valor: any, construto: Construto, operacao: string): number {
        if (typeof valor === 'number' && !Number.isNaN(valor)) return valor;
        const quociente = this.quocienteDaFracao(valor);
        if (quociente !== undefined) return quociente;

        if (construto instanceof Binario && construto.operador === 'junto com') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `Um texto concatenado não pode ser usado em "${operacao}". As operações são avaliadas da esquerda ` +
                `para a direita, sem precedência: calcule o número em outra declaração antes de concatená-lo.`,
                construto.linha
            );
        }

        const descricao = this.descrever(construto);
        const dica = construto instanceof ReferenciaContexto && valor === undefined
            ? ` Atribua um número a "${descricao}" antes, ou declare o seu tipo, como em "Um ${descricao} é um número."`
            : typeof valor === 'string' ? ` Ele é um texto.` : '';

        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${descricao}" não é um número, então não pode ser usado em "${operacao}".${dica}`,
            construto.linha
        );
    }

    private calcular(operador: string, esquerda: number, direita: number, linha: number): number {
        switch (operador) {
            case 'mais':
            case 'adicione':
                return esquerda + direita;
            case 'menos':
            case 'subtraia':
                return esquerda - direita;
            case 'vezes':
            case 'multiplique':
                return esquerda * direita;
            default: // 'dividido por', 'divida'
                if (direita === 0) {
                    throw new ErroEmTempoDeExecucao(undefined, 'Divisão por zero.', linha);
                }
                return esquerda / direita;
        }
    }

    /**
     * Converte um valor usado em concatenação para texto. Números são escritos
     * como na saída de "Escreva"; sinalizadores, como "sim" ou "não".
     */
    private exigirTexto(valor: any, construto: Construto): string {
        if (typeof valor === 'string') return valor;
        if (typeof valor === 'number' && !Number.isNaN(valor)) return String(valor);
        if (typeof valor === 'boolean') return valor ? 'sim' : 'não';

        const descricao = this.descrever(construto);
        const motivo = valor !== null && typeof valor === 'object'
            ? `é uma estrutura. Concatene os seus campos, como em "o campo desta ${descricao}".`
            : `não tem valor. Atribua um texto a "${descricao}" antes, ou declare o seu tipo, como em "Um ${descricao} é uma string."`;

        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${descricao}" não pode ser concatenado: ${motivo}`,
            construto.linha
        );
    }

    /**
     * O texto de um valor usado em "junto com".
     *
     * Como no compilador original, "junto com" só junta textos: a linguagem não converte números
     * nem sinalizadores sozinha. Valores que não são textos passam por uma rotina de conversão do
     * programa, como "Rotina para que se converta um número para uma string:" ou
     * "Rotina para que se atribua um número para uma string:"; sem ela, é um erro.
     * @param valor O valor a concatenar.
     * @param construto A expressão que produziu o valor, para as mensagens de erro.
     * @returns O texto do valor.
     */
    private async textoParaConcatenar(valor: any, construto: Construto): Promise<string> {
        if (typeof valor === 'string' || valor === undefined || valor === null) return this.exigirTexto(valor, construto);

        const cabecalho = this.rotinaDeConversaoParaTexto(valor);
        if (!cabecalho) {
            if (typeof valor === 'object') return this.exigirTexto(valor, construto);
            const descricao = this.descrever(construto);
            const tipo = typeof valor === 'number' ? 'número' : 'sinalizador';
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${descricao}" é ${this.artigoIndefinido(tipo)} ${tipo} e não pode ser concatenado: "junto com" só junta textos. ` +
                `Converta antes, como em "Converta ${construto instanceof ReferenciaContexto ? 'o ' + descricao : 'o valor'} para uma string denominada texto.", ` +
                `ou crie a rotina "Rotina para que se converta ${this.artigoIndefinido(tipo)} ${tipo} para uma string:".`,
                construto.linha
            );
        }

        const [origem, destino] = cabecalho.parametros;
        const saida: Conceito = { nome: destino.nome, valor: '' };
        await this.executarCorpoDaRotina(cabecalho, {
            [origem.nome]: { nome: origem.nome, valor: this.clonarValor(valor) },
            [destino.nome]: saida,
        }, construto.linha);
        return this.exigirTexto(saida.valor, construto);
    }

    /**
     * Procura, entre as rotinas do programa, uma que converta o valor para texto:
     * "converta um X para uma string" ou "atribua um X para uma string", em que X aceita o valor.
     * @param valor O valor a converter.
     * @returns O cabeçalho da rotina, ou `undefined` se não houver uma.
     */
    private rotinaDeConversaoParaTexto(valor: any): Cabecalho | undefined {
        for (const rotina of this.rotinasDoPrograma) {
            if (rotina.eFuncao) continue;
            for (const cabecalho of rotina.cabecalhos) {
                const [verbo, origem, preposicao, destino] = cabecalho.unidades;
                if (cabecalho.unidades.length !== 4 || verbo.tipo !== 'palavra' || !['converta', 'atribua'].includes(verbo.lexema.toLowerCase())) continue;
                if (preposicao.tipo !== 'palavra' || !['para', 'em'].includes(preposicao.lexema.toLowerCase())) continue;
                if (origem.tipo !== 'parametro' || destino.tipo !== 'parametro') continue;

                const raizDestino = this.tipos.raiz(this.tipos.resolverPorPrefixo(destino.parametro.tipo)?.nome ?? '')?.nome;
                if (!['string', 'texto'].includes(raizDestino ?? '')) continue;
                const raizOrigem = this.tipos.raiz(this.tipos.resolverPorPrefixo(origem.parametro.tipo)?.nome ?? '')?.nome;
                if (raizOrigem === undefined || ['string', 'texto'].includes(raizOrigem)) continue;
                if (this.compativel(valor, origem.parametro.tipo)) return cabecalho;
            }
        }
        return undefined;
    }

    async visitarExpressaoBinario(expressao: Binario): Promise<any> {
        if (expressao.operador === 'junto com') {
            const esquerda = await this.textoParaConcatenar(await this.avaliar(expressao.esquerda), expressao.esquerda);
            const direita = await this.textoParaConcatenar(await this.avaliar(expressao.direita), expressao.direita);
            return esquerda + direita;
        }

        const esquerda = this.exigirNumero(await this.avaliar(expressao.esquerda), expressao.esquerda, expressao.operador);
        const direita = this.exigirNumero(await this.avaliar(expressao.direita), expressao.direita, expressao.operador);
        return this.calcular(expressao.operador, esquerda, direita, expressao.linha);
    }

    async visitarExpressaoTalComo(expressao: TalComo): Promise<any> {
        const valor = await this.avaliar(expressao.valor);
        const tipo = this.tipos.resolverPorPrefixo(expressao.tipo);
        if (!tipo) {
            throw new ErroEmTempoDeExecucao(undefined, `O tipo "${expressao.tipo}" de "tal como" não foi definido.`, expressao.linha);
        }

        const tipoDoValor = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
        if (!tipoDoValor || tipoDoValor === tipo.nome || !this.estruturasAparentadas(tipoDoValor, tipo.nome)) return valor;
        return this.copiarPorPosicao(valor, tipo.nome);
    }

    async visitarExpressaoFracaoLiteral(expressao: FracaoLiteral): Promise<any> {
        return this.calcular('dividido por', expressao.numerador, expressao.denominador, expressao.linha);
    }

    /**
     * O quociente de uma estrutura com numerador e denominador numéricos, como as frações
     * da biblioteca original, para usá-la onde se espera um número: "3840 vezes a fração".
     * Devolve `undefined` para outros valores ou denominador 0.
     */
    private quocienteDaFracao(valor: any): number | undefined {
        if (valor === null || typeof valor !== 'object' || !valor[TIPO_ESTRUTURA]) return undefined;
        const { numerador, denominador } = valor;
        if (typeof numerador !== 'number' || typeof denominador !== 'number' || denominador === 0) return undefined;
        return numerador / denominador;
    }

    /**
     * Uma fração literal como valor de um parâmetro: a estrutura do tipo do parâmetro, se ele tiver
     * os campos "numerador" e "denominador", com os números da fração. Senão, `undefined`.
     */
    private fracaoComoEstrutura(fracao: FracaoLiteral, nomeTipo: string): any {
        const tipo = this.tipos.resolverPorPrefixo(nomeTipo);
        if (!tipo || !this.tipos.campo(tipo.nome, 'numerador') || !this.tipos.campo(tipo.nome, 'denominador')) return undefined;
        const valor = this.tipos.valorPadrao(tipo.nome);
        valor.numerador = fracao.numerador;
        valor.denominador = fracao.denominador;
        return valor;
    }

    async visitarExpressaoQuantidadeComUnidade(expressao: QuantidadeComUnidade): Promise<any> {
        const valor = this.exigirNumero(await this.avaliar(expressao.valor), expressao.valor, expressao.unidade);
        const escala = this.tipos.escalaDe(expressao.unidade);
        if (escala === undefined) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${expressao.unidade}" não é uma unidade de medida: o seu tipo não é um número.`,
                expressao.linha
            );
        }
        return valor * escala;
    }

    async visitarExpressaoUnario(expressao: Unario): Promise<any> {
        return -this.exigirNumero(await this.avaliar(expressao.operando), expressao.operando, '-');
    }

    async visitarDeclaracaoOperacaoAritmetica(declaracao: OperacaoAritmetica): Promise<any> {
        const atual = this.exigirNumero(await this.avaliar(declaracao.alvo), declaracao.alvo, declaracao.verbo);
        const operando = this.exigirNumero(await this.avaliar(declaracao.operando), declaracao.operando, declaracao.verbo);
        const resultado = this.calcular(declaracao.verbo, atual, operando, declaracao.linha);
        await this.atribuirAoAlvo(declaracao.alvo, resultado, declaracao.linha);
        return null;
    }

    /**
     * Valida que um valor é uma lista encadeada e devolve o tipo dos seus itens.
     */
    private exigirLista(lista: any, construto: Construto, operacao: string): string {
        const item = lista !== null && typeof lista === 'object' ? this.tipos.itemDaLista(lista[TIPO_ESTRUTURA]) : undefined;
        if (item) return item;

        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${this.descrever(construto)}" não é uma lista, então não pode ser usado em "${operacao}". ` +
            `Listas são definidas por um tipo de item, como em "Um vértice é uma lista com uma localização.", ` +
            `e usadas no plural: "os vértices".`,
            construto.linha
        );
    }

    /**
     * Valida que um valor é um item que pode estar na lista encadeada de itens do tipo dado.
     */
    private exigirItem(valor: any, construto: Construto, item: string, operacao: string): void {
        const tipo = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
        if (tipo && this.tipos.derivaDe(tipo, item)) {
            this.exigirNaoDestruido(valor, construto, operacao);
            return;
        }

        const motivo = valor === undefined || valor === null ? 'é inexistente' : `não é do tipo "${item}"`;
        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${this.descrever(construto)}" ${motivo}, então não pode ser usado em "${operacao}" em uma lista de itens do tipo "${item}".`,
            construto.linha
        );
    }

    /**
     * Impede o uso de um item já destruído por meio de outro nome que ainda aponta para ele.
     * @param uso O que se tentou fazer com o item, para a mensagem: "acrescente", "o campo "x" de".
     */
    private exigirNaoDestruido(valor: any, construto: Construto, uso: string): void {
        if (valor === null || typeof valor !== 'object' || valor[DESTRUIDO] === undefined) return;

        const usoDescrito = uso.startsWith('o campo') ? `acessar ${uso} "${this.descrever(construto)}"` : `usá-lo em "${uso}"`;
        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${this.descrever(construto)}" aponta para um item do tipo "${valor[TIPO_ESTRUTURA]}" ` +
            `que foi destruído na linha ${valor[DESTRUIDO]}, então não é possível ${usoDescrito}. ` +
            `Use "Crie" ou atribua outro item a "${this.descrever(construto)}" antes.`,
            construto.linha
        );
    }

    /** Um item só pode estar em uma lista de cada vez. */
    private exigirItemLivre(valor: any, construto: Construto, linha: number): void {
        if (!valor[LISTA_DONA]) return;

        const descricao = this.descrever(construto);
        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${descricao}" já está em uma lista. Remova-o antes com "Remova", ` +
            `ou monte um item novo com "Crie".`,
            linha
        );
    }

    async visitarDeclaracaoSubdivida(declaracao: Subdivida): Promise<any> {
        const origem = await this.avaliar(declaracao.origem);
        const erro = (mensagem: string) => new ErroEmTempoDeExecucao(undefined, mensagem, declaracao.linha);

        if (typeof origem === 'string') {
            if (declaracao.sob) throw erro(`"sob" só pode ser usado ao subdividir listas. Para textos, use "usando" e um separador.`);
            if (!declaracao.separador) {
                throw erro(`Diga qual separador usar ao subdividir "${this.descrever(declaracao.origem)}", como em "usando ",".".`);
            }
            const separador = this.exigirTexto(await this.avaliar(declaracao.separador), declaracao.separador);
            if (separador === '') throw erro(`O separador não pode ser vazio.`);

            if (declaracao.alvos.length === 2) {
                const posicao = origem.indexOf(separador);
                const [anterior, posterior] = posicao < 0
                    ? [origem, '']
                    : [origem.slice(0, posicao), origem.slice(posicao + separador.length)];
                await this.atribuirAoAlvo(declaracao.alvos[0], anterior, declaracao.linha);
                await this.atribuirAoAlvo(declaracao.alvos[1], posterior, declaracao.linha);
                return null;
            }

            // "Subdivida a string em uns conjuntos de texto usando ",".": um item por parte.
            const lista = await this.avaliar(declaracao.alvos[0]);
            const item = this.exigirLista(lista, declaracao.alvos[0], 'subdivida');
            const campo = this.campoUnico(item, declaracao.linha);
            this.esvaziarLista(lista);
            for (const parte of origem === '' ? [] : origem.split(separador)) {
                const novo = this.tipos.valorPadrao(item);
                novo[campo] = parte;
                this.ligar(lista, item, novo, lista[`último ${item}`], undefined);
            }
            return null;
        }

        const item = this.exigirLista(origem, declaracao.origem, 'subdivida');
        if (declaracao.separador) throw erro(`"usando" só pode ser usado ao subdividir textos. Para listas, use "sob" e um item.`);
        if (declaracao.alvos.length !== 2) {
            throw erro(`Uma lista é subdividida em duas, como em "em uns ${this.descrever(declaracao.origem)} anteriores e uns ${this.descrever(declaracao.origem)} posteriores".`);
        }

        const partes = await Promise.all(declaracao.alvos.map(alvo => this.avaliar(alvo)));
        partes.forEach((parte, indice) => {
            if (this.exigirLista(parte, declaracao.alvos[indice], 'subdivida') !== item) {
                throw erro(`"${this.descrever(declaracao.alvos[indice])}" não é uma lista de itens do tipo "${item}".`);
            }
        });
        if (partes[0] === partes[1]) throw erro(`As duas partes precisam ser listas diferentes.`);

        const itens: any[] = [];
        for (let atual = origem[`primeiro ${item}`]; atual; atual = atual[`próximo ${item}`]) itens.push(atual);

        let divisao = Math.floor(itens.length / 2);
        if (declaracao.sob) {
            const referencia = await this.avaliar(declaracao.sob);
            if (referencia === undefined || referencia === null) {
                divisao = itens.length; // Como no original: sem o item, tudo vai para a primeira parte.
            } else {
                this.exigirItem(referencia, declaracao.sob, item, 'subdivida');
                divisao = itens.indexOf(referencia);
                if (referencia[LISTA_DONA] !== origem || divisao < 0) {
                    throw erro(`"${this.descrever(declaracao.sob)}" não está em "${this.descrever(declaracao.origem)}".`);
                }
            }
        }

        // As partes perdem os itens que tinham; a origem, que pode ser uma das partes, também.
        [origem, ...partes].forEach(lista => this.esvaziarLista(lista));
        itens.forEach((atual, indice) => {
            const destino = indice < divisao ? partes[0] : partes[1];
            this.ligar(destino, item, atual, destino[`último ${item}`], undefined);
        });
        return null;
    }

    async visitarDeclaracaoClassifique(declaracao: Classifique): Promise<any> {
        const lista = await this.avaliar(declaracao.lista);
        const item = this.exigirLista(lista, declaracao.lista, 'classifique');

        const itens: any[] = [];
        for (let atual = lista[`primeiro ${item}`]; atual; atual = atual[`próximo ${item}`]) itens.push(atual);
        if (itens.length < 2) return null;

        const campo = declaracao.campo ?? this.campoUnico(item, declaracao.linha);
        const chave = this.chaveCampo(itens[0], campo);
        const valores = new Map<any, any>();
        for (const atual of itens) {
            if (!Object.prototype.hasOwnProperty.call(atual, chave)) {
                throw new ErroEmTempoDeExecucao(undefined, `Os itens de "${this.descrever(declaracao.lista)}" não possuem o campo "${campo}".`, declaracao.linha);
            }
            valores.set(atual, atual[chave]);
        }

        const tipos = new Set([...valores.values()].map(valor => typeof valor));
        if (tipos.size !== 1 || !(tipos.has('number') || tipos.has('string'))) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `Não é possível classificar "${this.descrever(declaracao.lista)}" por "${campo}": ` +
                `os valores desse campo precisam ser todos números ou todos textos.`,
                declaracao.linha
            );
        }

        const ordemAlfabetica = new Intl.Collator('pt', { sensitivity: 'base', numeric: true });
        const comparar = tipos.has('number')
            ? (a: any, b: any) => valores.get(a) - valores.get(b)
            : (a: any, b: any) => ordemAlfabetica.compare(valores.get(a), valores.get(b));
        itens.sort(declaracao.decrescente ? (a, b) => comparar(b, a) : comparar); // Array.sort é estável.

        // Religa os mesmos itens na nova ordem.
        itens.forEach((atual, indice) => {
            atual[`${item} anterior`] = itens[indice - 1];
            atual[`próximo ${item}`] = itens[indice + 1];
        });
        lista[`primeiro ${item}`] = itens[0];
        lista[`último ${item}`] = itens[itens.length - 1];
        return null;
    }

    /**
     * O campo que ordena uma lista quando "Classifique" não diz qual:
     * o único campo dos itens, além dos que os encadeiam.
     */
    private campoUnico(item: string, linha: number): string {
        const encadeamento = this.tipos.camposDeEncadeamento(item);
        const campos = (this.tipos.raiz(item)?.campos ?? []).filter(c => !encadeamento.has(c.nome));
        if (campos.length === 1) return campos[0].nome;

        throw new ErroEmTempoDeExecucao(
            undefined,
            `Diga por qual campo classificar os itens do tipo "${item}", como em "por ${campos[0]?.nome ?? 'nome'}".`,
            linha
        );
    }

    async visitarDeclaracaoObtenha(declaracao: Obtenha): Promise<any> {
        const origem = await this.avaliar(declaracao.origem);

        // "Obtenha um caractere desde a string.": retira um caractere do texto.
        if (typeof origem === 'string') {
            const caractere = declaracao.regressivamente ? origem.slice(-1) : origem.slice(0, 1);
            const resto = declaracao.regressivamente ? origem.slice(0, -1) : origem.slice(1);
            await this.atribuirAoAlvo(declaracao.origem, resto, declaracao.linha);
            await this.atribuirAoAlvo(declaracao.alvo, caractere, declaracao.linha);
            return null;
        }

        const item = this.exigirLista(origem, declaracao.origem, 'obtenha');
        const atual = await this.avaliar(declaracao.alvo);
        if (atual !== undefined && atual !== null) this.exigirItem(atual, declaracao.alvo, item, 'obtenha');

        const [inicio, seguinte] = declaracao.regressivamente
            ? [`último ${item}`, `${item} anterior`]
            : [`primeiro ${item}`, `próximo ${item}`];
        // Um item que não está nesta lista (inexistente, recém-criado ou de outra lista) começa pelo início.
        const proximo = atual?.[LISTA_DONA] === origem ? atual[seguinte] : origem[inicio];
        await this.atribuirAoAlvo(declaracao.alvo, proximo, declaracao.linha);
        return null;
    }

    /**
     * Os campos que encadeiam uma lista só mudam por Acrescente, Insira e Remova;
     * alterá-los diretamente deixaria a lista inconsistente.
     */
    private exigirCampoAlteravel(alvo: AcessoPossessivo, dono: any, chave: string, participio: string, linha: number): void {
        const tipoDono = dono[TIPO_ESTRUTURA];
        if (!this.tipos.camposDeEncadeamento(tipoDono).has(chave) && !this.tipos.itemDaLista(tipoDono)) return;

        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${alvo.campo}" encadeia uma lista e não pode ser ${participio} diretamente. ` +
            `Use "Remova" e "Insira" para mudar os itens de lugar, ou trabalhe com a lista inteira, como em "Esvazie os vértices."`,
            linha
        );
    }

    async visitarDeclaracaoPreserve(declaracao: Preserve): Promise<any> {
        const contexto = this.pilhaEscoposExecucao.topoDaPilha().contexto;
        const nome = declaracao.parametro.nome;
        const nomeOriginal = `${nome} original`;

        // Executado de novo (por exemplo, depois de um "Reitere"), recomeça a cópia a partir do original.
        if (Object.prototype.hasOwnProperty.call(contexto, nomeOriginal)) {
            contexto[nome].valor = this.clonarValor(contexto[nomeOriginal].valor);
            return null;
        }

        // Uma rotina com vários cabeçalhos pode ter sido chamada por um que não tem este parâmetro.
        const original: Conceito = contexto[nome] ?? this.resolverConceito(declaracao.parametro);
        contexto[nomeOriginal] = original;
        contexto[nome] = { nome, valor: this.clonarValor(original.valor), tipo: original.tipo };
        return null;
    }

    async visitarDeclaracaoAltereLetras(declaracao: AltereLetras): Promise<any> {
        const texto = await this.avaliar(declaracao.alvo);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.alvo)}" não é um texto, então não é possível converter suas letras para ${declaracao.caixa}.`,
                declaracao.linha
            );
        }
        if (declaracao.alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(declaracao.alvo);
            this.exigirCampoAlteravel(declaracao.alvo, dono, this.chaveCampo(dono, declaracao.alvo.campo), 'alterado', declaracao.linha);
        }

        const converter = (trecho: string) => declaracao.caixa === 'maiúsculas' ? trecho.toLocaleUpperCase('pt-BR') : trecho.toLocaleLowerCase('pt-BR');
        let convertido: string;
        if (declaracao.apenasPrimeiraLetra) {
            // Como "Capitalize" na biblioteca original: pula espaços e caracteres de controle do início.
            const indice = texto.split('').findIndex(caractere => !/[\u0000-\u0020\u007f\u00a0]/.test(caractere));
            convertido = indice < 0 ? texto : texto.slice(0, indice) + converter(texto[indice]) + texto.slice(indice + 1);
        } else {
            convertido = converter(texto);
        }

        await this.atribuirAoAlvo(declaracao.alvo, convertido, declaracao.linha);
        return null;
    }

    async visitarDeclaracaoGlobal(declaracao: Global): Promise<any> {
        return null; // Já definida antes da execução, em "interpretar".
    }

    /**
     * Registra o tipo próprio de uma variável global, com a mesma herança dos tipos do programa:
     * "A moldura padrão é uma caixa com uma cor." tem os campos da caixa e a cor, e vale como uma caixa.
     * Com um item de lista como base, a variável é um item que pode estar nas listas do item original.
     */
    private registrarTipoProprio(declaracao: Global): void {
        const tipoProprio = declaracao.tipoProprio!;
        if (['estrutura', 'lista'].includes(tipoProprio.nomeBase)) {
            this.registrarTipo(tipoProprio);
            return;
        }

        const base = this.tipos.resolverPorPrefixo(tipoProprio.nomeBase);
        if (!base) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `O tipo "${tipoProprio.nomeBase}" da variável global "${declaracao.nome}" não foi definido. Defina o tipo, como em "Um ponto é uma estrutura com um x e um y."`,
                declaracao.linha
            );
        }
        // Itens de lista também servem de base ("A tarefa padrão é uma tarefa com um prazo."); listas, não.
        const eItemDeLista = !!this.tipos.tipoDeItemOriginal(base.nome);
        if (!this.tipos.raiz(base.nome)?.campos || (this.tipos.ePorReferencia(base.nome) && !eItemDeLista)) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${base.nome}" não é uma estrutura nem um item de lista, então a variável global "${declaracao.nome}" não pode acrescentar campos a ele. ` +
                `Use "uma estrutura com", como em "O mouse é uma estrutura com uma tecla denominada botão esquerdo."`,
                declaracao.linha
            );
        }

        this.tipos.definir({ nome: tipoProprio.nome, base: base.nome, campos: this.camposComHeranca(base.nome, tipoProprio.campos) });
    }

    private async definirGlobal(declaracao: Global): Promise<void> {
        const erro = (mensagem: string) => new ErroEmTempoDeExecucao(undefined, mensagem, declaracao.linha);
        const valor = declaracao.valor ? await this.avaliar(declaracao.valor) : undefined;

        let tipo: string;
        if (declaracao.tipo) {
            const tipoDeclarado = this.tipos.resolverPorPrefixo(declaracao.tipo);
            if (!tipoDeclarado) {
                throw erro(`O tipo "${declaracao.tipo}" da variável global "${declaracao.nome}" não foi definido. Defina o tipo, como em "Uma tecla é um número."`);
            }
            tipo = tipoDeclarado.nome;
        } else {
            tipo = typeof valor === 'number' ? 'número' : typeof valor === 'boolean' ? 'sinalizador' : 'string';
            if (!['number', 'boolean', 'string'].includes(typeof valor)) {
                throw erro(`O valor da variável global "${declaracao.nome}" precisa ser um número, um texto, "sim" ou "não".`);
            }
        }

        // "A raiz de dois é uma fração igual a 1414213562/1000000000.": a estrutura com o numerador e o denominador.
        const fracao = declaracao.valor ? await this.fracaoDeGlobal(declaracao.valor, tipo) : undefined;

        this.pilhaEscoposExecucao.pilha[0].contexto[declaracao.nome] = {
            nome: declaracao.nome,
            tipo,
            valor: fracao ?? (declaracao.valor ? this.valorDeGlobal(declaracao, tipo, valor, erro) : this.tipos.valorPadrao(tipo)),
        };
    }

    /**
     * O valor de uma variável global de um tipo com numerador e denominador, quando o valor dado é
     * uma fração: "1414213562/1000000000", "-1/4" ou "o número / 2".
     * @param valor O valor da declaração.
     * @param tipo O tipo da variável global.
     * @returns A estrutura com o numerador e o denominador, ou `undefined` se o tipo não for uma fração
     * ou o valor não for uma fração de números inteiros.
     */
    private async fracaoDeGlobal(valor: Construto, tipo: string): Promise<any> {
        let numerador: any;
        let denominador: any;
        if (valor instanceof FracaoLiteral) {
            numerador = valor.numerador;
            denominador = valor.denominador;
        } else if (valor instanceof Unario && valor.operando instanceof FracaoLiteral) {
            numerador = -valor.operando.numerador;
            denominador = valor.operando.denominador;
        } else if (valor instanceof Binario && valor.operador === 'dividido por') {
            numerador = await this.avaliar(valor.esquerda);
            denominador = await this.avaliar(valor.direita);
        } else {
            return undefined;
        }
        if (!Number.isInteger(numerador) || !Number.isInteger(denominador)) return undefined;
        return this.fracaoComoEstrutura(new FracaoLiteral(valor.linha, numerador, denominador), tipo);
    }

    /** Confere o valor inicial de uma variável global com o seu tipo, como "um sinalizador igual a 1". */
    private valorDeGlobal(declaracao: Global, tipo: string, valor: any, erro: (mensagem: string) => ErroEmTempoDeExecucao): any {
        const raiz = this.tipos.raiz(tipo)?.nome ?? tipo;
        const descricao = `da variável global "${declaracao.nome}", que é ${tipo === raiz ? `do tipo "${tipo}"` : `um "${tipo}" (${raiz})`}`;
        switch (raiz) {
            case 'número':
            case 'byte':
                if (typeof valor === 'number') return valor;
                throw erro(`${this.descreverValorDeGlobal(valor)} não pode ser o valor ${descricao}. Use um número.`);
            case 'string':
            case 'texto':
                if (typeof valor === 'string') return valor;
                // Um hexadecimal num texto são os bytes que ele forma: "$00" é o caractere de código 0.
                if (declaracao.valor instanceof Literal && declaracao.valor.digitosHexadecimais !== undefined) {
                    return this.bytesDoHexadecimal(declaracao.valor.digitosHexadecimais);
                }
                throw erro(`${this.descreverValorDeGlobal(valor)} não pode ser o valor ${descricao}. Use um texto entre aspas.`);
            case 'caractere':
                // Como na biblioteca original, um código também serve: "A próxima letra é uma letra igual a 65."
                if (typeof valor === 'string' && valor.length === 1) return valor;
                if (typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= 255) {
                    return new TextDecoder(this.codificacao).decode(Uint8Array.of(valor));
                }
                throw erro(`${this.descreverValorDeGlobal(valor)} não pode ser o valor ${descricao}. Use um caractere entre aspas ou um código de 0 a 255.`);
            case 'sinalizador':
                // Na biblioteca original, 1 é ativo e 0 é inativo.
                if (typeof valor === 'boolean') return valor;
                if (valor === 0 || valor === 1) return valor === 1;
                throw erro(`${this.descreverValorDeGlobal(valor)} não pode ser o valor ${descricao}. Use "sim", "não", 1 ou 0.`);
            default:
                // "Um detector é uma estrutura com 4 bytes.": só bytes, sem campos com nome, guarda um número.
                if (typeof valor === 'number' && this.eEstruturaSoDeBytes(tipo)) return valor;
                throw erro(`Só variáveis globais de tipos simples (números, textos, caracteres e sinalizadores) podem ter um valor inicial, e "${tipo}" não é um deles.`);
        }
    }

    /**
     * Verifica se um tipo é uma estrutura feita só de bytes, sem campos com nome, como em
     * "Um detector é uma estrutura com 4 bytes.". A biblioteca original dá a esses tipos
     * valores iniciais numéricos: "O detector de ignição é um detector igual a 1.".
     * @param tipo O nome do tipo.
     * @returns Verdadeiro se todos os campos forem blocos de bytes.
     */
    private eEstruturaSoDeBytes(tipo: string): boolean {
        const campos = this.tipos.raiz(tipo)?.campos;
        return !!campos && campos.length > 0 &&
            campos.every(campo => campo.tipo === undefined && ['byte', 'bytes'].includes(campo.nome));
    }

    /**
     * O texto formado pelos bytes de um hexadecimal, dois dígitos por byte, em Windows-1252.
     * @param digitos Os dígitos, sem o "$". Um número ímpar de dígitos ganha um 0 à esquerda.
     * @returns O texto com um caractere por byte.
     */
    private bytesDoHexadecimal(digitos: string): string {
        const pares = (digitos.length % 2 ? '0' + digitos : digitos).match(/../g) ?? [];
        return new TextDecoder(this.codificacao).decode(Uint8Array.from(pares.map(par => parseInt(par, 16))));
    }

    private descreverValorDeGlobal(valor: any): string {
        if (typeof valor === 'string') return `O texto "${valor}"`;
        if (typeof valor === 'boolean') return `"${valor ? 'sim' : 'não'}"`;
        return `O valor ${valor}`;
    }

    async visitarDeclaracaoProcesse(declaracao: Processe): Promise<any> {
        if (declaracao.ponteiro) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"Processe" com um ponteiro chama código nativo, que não pode ser executado aqui.`,
                declaracao.linha
            );
        }

        // Sem ponteiro, o construtor de Processe sempre preenche a biblioteca e a função.
        const funcao = this.funcoesExternas.get(chaveFuncaoExterna(declaracao.biblioteca!, declaracao.funcao!));
        if (!funcao) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `A função "${declaracao.funcao}" da biblioteca "${declaracao.biblioteca}" não está disponível neste interpretador.`,
                declaracao.linha
            );
        }

        const argumentos = [];
        for (const argumento of declaracao.argumentos) argumentos.push(await this.avaliar(argumento));
        const resultado = await funcao(argumentos);
        if (declaracao.destino) {
            // Como no original, que lê o resultado do registrador EAX, sempre há um valor.
            await this.atribuirAoAlvo(declaracao.destino, resultado ?? 0, declaracao.linha);
        }
        return null;
    }

    async visitarDeclaracaoDecodifique(declaracao: Decodifique): Promise<any> {
        throw new ErroEmTempoDeExecucao(
            undefined,
            `"Decodifique ${declaracao.codigo}" insere código de máquina, que não pode ser executado aqui.`,
            declaracao.linha
        );
    }

    async visitarDeclaracaoCite(declaracao: Cite): Promise<any> {
        const texto = await this.avaliar(declaracao.alvo);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.alvo)}" não é um texto, então não é possível citá-lo.`,
                declaracao.linha
            );
        }
        if (declaracao.alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(declaracao.alvo);
            this.exigirCampoAlteravel(declaracao.alvo, dono, this.chaveCampo(dono, declaracao.alvo.campo), 'alterado', declaracao.linha);
        }

        await this.atribuirAoAlvo(declaracao.alvo, '"' + texto.split('"').join('""') + '"', declaracao.linha);
        return null;
    }

    async visitarDeclaracaoRemovaAspas(declaracao: RemovaAspas): Promise<any> {
        const texto = await this.avaliar(declaracao.alvo);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.alvo)}" não é um texto, então não é possível remover suas aspas.`,
                declaracao.linha
            );
        }
        if (!texto.startsWith('"')) return null;
        if (declaracao.alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(declaracao.alvo);
            this.exigirCampoAlteravel(declaracao.alvo, dono, this.chaveCampo(dono, declaracao.alvo.campo), 'alterado', declaracao.linha);
        }

        // Como na biblioteca original: o último caractere é tido como as aspas de fechamento,
        // e cada par de aspas no meio vira uma só.
        let resultado = '';
        for (let indice = 1; indice < texto.length - 1; indice++) {
            resultado += texto[indice];
            if (texto[indice] === '"') indice++;
        }

        await this.atribuirAoAlvo(declaracao.alvo, resultado, declaracao.linha);
        return null;
    }

    async visitarDeclaracaoApare(declaracao: Apare): Promise<any> {
        const texto = await this.avaliar(declaracao.alvo);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.alvo)}" não é um texto, então não é possível remover caracteres dele.`,
                declaracao.linha
            );
        }
        if (declaracao.alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(declaracao.alvo);
            this.exigirCampoAlteravel(declaracao.alvo, dono, this.chaveCampo(dono, declaracao.alvo.campo), 'alterado', declaracao.linha);
        }

        let resultado: string;
        if (declaracao.caractere !== undefined) {
            // "Remova alguma barra invertida final": no máximo um caractere, como na biblioteca original.
            resultado = texto.endsWith(declaracao.caractere) ? texto.slice(0, -declaracao.caractere.length) : texto;
        } else if (declaracao.quantidade) {
            const quantidade = await this.avaliar(declaracao.quantidade);
            if (typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 0) {
                throw new ErroEmTempoDeExecucao(
                    undefined,
                    `A quantidade de caracteres a remover precisa ser um número inteiro e não negativo, como 2, e "${this.descrever(declaracao.quantidade)}" não é.`,
                    declaracao.linha
                );
            }
            // Como na biblioteca original, remover mais caracteres do que o texto tem o deixa vazio.
            resultado = declaracao.lado === 'início' ? texto.slice(quantidade) : texto.slice(0, Math.max(0, texto.length - quantidade));
        } else {
            // Os caracteres "irrelevantes" da biblioteca original: espaço, controles, DEL, espaço rígido e alguns não usados.
            const ignoraveis = '[\\u0000-\\u0020\\u007f\\u0081\\u008d\\u008f\\u0090\\u009d\\u00a0]+';
            resultado = texto;
            if (declaracao.lado !== 'final') resultado = resultado.replace(new RegExp('^' + ignoraveis), '');
            if (declaracao.lado !== 'início') resultado = resultado.replace(new RegExp(ignoraveis + '$'), '');
        }

        await this.atribuirAoAlvo(declaracao.alvo, resultado, declaracao.linha);
        return null;
    }

    async visitarDeclaracaoSubstitua(declaracao: Substitua): Promise<any> {
        const texto = await this.avaliar(declaracao.texto);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.texto)}" não é um texto, então não é possível substituir trechos nele.`,
                declaracao.linha
            );
        }
        const trecho = this.exigirTexto(await this.avaliar(declaracao.trecho), declaracao.trecho);
        if (trecho === '') throw new ErroEmTempoDeExecucao(undefined, `O trecho a substituir não pode ser vazio.`, declaracao.linha);
        const novo = this.exigirTexto(await this.avaliar(declaracao.novo), declaracao.novo);
        if (declaracao.texto instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(declaracao.texto);
            this.exigirCampoAlteravel(declaracao.texto, dono, this.chaveCampo(dono, declaracao.texto.campo), 'alterado', declaracao.linha);
        }

        // Todas as ocorrências, da esquerda para a direita, sem diferenciar maiúsculas de minúsculas.
        const onde = textoComparavel(texto, false);
        const oque = textoComparavel(trecho, false);
        let resultado = '';
        let inicio = 0;
        for (let indice = onde.indexOf(oque); indice >= 0; indice = onde.indexOf(oque, inicio)) {
            resultado += texto.slice(inicio, indice) + novo;
            inicio = indice + trecho.length;
        }
        resultado += texto.slice(inicio);

        await this.atribuirAoAlvo(declaracao.texto, resultado, declaracao.linha);
        return null;
    }

    async visitarDeclaracaoEncontre(declaracao: Encontre): Promise<any> {
        const texto = await this.avaliar(declaracao.texto);
        if (typeof texto !== 'string') {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.texto)}" não é um texto, então não é possível procurar nele com "encontre".`,
                declaracao.linha
            );
        }

        const trecho = this.exigirTexto(await this.avaliar(declaracao.trecho), declaracao.trecho);
        if (trecho === '') {
            throw new ErroEmTempoDeExecucao(undefined, `O trecho a procurar não pode ser vazio.`, declaracao.linha);
        }

        // A posição precisa caber no alvo: um número, ou um conceito ainda sem tipo.
        let tipoAlvo: string | undefined;
        if (declaracao.alvo instanceof ReferenciaContexto) {
            tipoAlvo = this.resolverConceito(declaracao.alvo).tipo;
        } else {
            const dono = await this.avaliarDonoDoCampo(declaracao.alvo);
            const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], this.chaveCampo(dono, declaracao.alvo.campo));
            tipoAlvo = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
        }
        if (tipoAlvo && !['número', 'byte'].includes(this.tipos.raiz(tipoAlvo)?.nome ?? '')) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.alvo)}" é do tipo "${tipoAlvo}" e não pode receber uma posição. ` +
                `Use um número, como em "Encontre uma posição na string usando ",".".`,
                declaracao.linha
            );
        }

        // Posições contadas em caracteres, como em "Insira" e em "a quantidade de caracteres".
        // Sem diferenciar maiúsculas de minúsculas, como "começa com" na biblioteca original.
        const [onde, oque] = [textoComparavel(texto, false), textoComparavel(trecho, false)];
        const indice = declaracao.regressivamente ? onde.lastIndexOf(oque) : onde.indexOf(oque);
        const posicao = indice + 1; // indexOf devolve -1 quando não encontra: a posição fica 0.
        await this.atribuirAoAlvo(declaracao.alvo, posicao, declaracao.linha);
        return null;
    }

    async visitarDeclaracaoPermute(declaracao: Permute): Promise<any> {
        const lados = await Promise.all([declaracao.primeiro, declaracao.segundo].map(async alvo => {
            let tipo: string | undefined;
            if (alvo instanceof AcessoPossessivo) {
                const dono = await this.avaliarDonoDoCampo(alvo);
                const chave = this.chaveCampo(dono, alvo.campo);
                this.exigirCampoAlteravel(alvo, dono, chave, 'permutado', declaracao.linha);
                const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], chave);
                tipo = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
            }
            const conceito = await this.vincularArgumento(alvo, '');
            return { alvo, conceito, tipo: tipo ?? conceito.tipo };
        }));
        const [primeiro, segundo] = lados;
        const [valorPrimeiro, valorSegundo] = [primeiro.conceito.valor, segundo.conceito.valor];

        // Listas encadeadas trocam os seus itens e continuam sendo as mesmas listas.
        const itemPrimeiro = valorPrimeiro !== null && typeof valorPrimeiro === 'object' ? this.tipos.itemDaLista(valorPrimeiro[TIPO_ESTRUTURA]) : undefined;
        const itemSegundo = valorSegundo !== null && typeof valorSegundo === 'object' ? this.tipos.itemDaLista(valorSegundo[TIPO_ESTRUTURA]) : undefined;
        if (itemPrimeiro || itemSegundo) {
            if (itemPrimeiro !== itemSegundo) {
                throw new ErroEmTempoDeExecucao(
                    undefined,
                    `"${this.descrever(primeiro.alvo)}" e "${this.descrever(segundo.alvo)}" precisam ser listas de itens do mesmo tipo para serem permutadas.`,
                    declaracao.linha
                );
            }
            if (valorPrimeiro === valorSegundo) return null;

            const item = itemPrimeiro!;
            for (const chave of [`primeiro ${item}`, `último ${item}`]) {
                [valorPrimeiro[chave], valorSegundo[chave]] = [valorSegundo[chave], valorPrimeiro[chave]];
            }
            for (const lista of [valorPrimeiro, valorSegundo]) {
                for (let atual = lista[`primeiro ${item}`]; atual; atual = atual[`próximo ${item}`]) atual[LISTA_DONA] = lista;
            }
            return null;
        }

        // Cada lado precisa aceitar o valor do outro: um número não recebe um texto.
        for (const [destino, valor, origem] of [[primeiro, valorSegundo, segundo], [segundo, valorPrimeiro, primeiro]] as const) {
            if (destino.tipo && !this.compativel(valor, destino.tipo)) {
                throw new ErroEmTempoDeExecucao(
                    undefined,
                    `Não é possível permutar "${this.descrever(primeiro.alvo)}" com "${this.descrever(segundo.alvo)}": ` +
                    `"${this.descrever(destino.alvo)}" é do tipo "${destino.tipo}" e não aceita o valor de "${this.descrever(origem.alvo)}".`,
                    declaracao.linha
                );
            }
        }

        primeiro.conceito.valor = valorSegundo;
        segundo.conceito.valor = valorPrimeiro;
        return null;
    }

    async visitarDeclaracaoDestrua(declaracao: Destrua): Promise<any> {
        const alvo = declaracao.alvo;
        const valor = await this.avaliar(alvo);
        if (valor === undefined || valor === null) return null; // Nada a destruir.
        this.exigirNaoDestruido(valor, alvo, 'destrua');

        const tipo = typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
        if (this.tipos.itemDaLista(tipo)) {
            this.destruirLista(valor, new Set(), declaracao.linha);
            return null;
        }

        if (!this.eItemDeLista(tipo)) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(alvo)}" não é um item de lista nem uma lista, então não pode ser destruído. ` +
                `Para devolvê-lo ao valor inicial, use "Limpe".`,
                declaracao.linha
            );
        }

        this.destruirItem(valor, new Set(), declaracao.linha);

        // O item destruído passa a ser inexistente. Os campos que encadeiam listas
        // já foram atualizados quando o item saiu da sua lista.
        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const chave = this.chaveCampo(dono, alvo.campo);
            const tipoDono = dono[TIPO_ESTRUTURA];
            if (this.tipos.camposDeEncadeamento(tipoDono).has(chave) || this.tipos.itemDaLista(tipoDono)) return null;
        }
        await this.atribuirAoAlvo(alvo, undefined, declaracao.linha);
        return null;
    }

    /** Destrói cada item de uma lista, que fica vazia. */
    private destruirLista(lista: any, visitados: Set<any>, linha: number): void {
        const item = this.tipos.itemDaLista(lista[TIPO_ESTRUTURA])!;
        for (let atual = lista[`primeiro ${item}`]; atual; atual = lista[`primeiro ${item}`]) {
            this.destruirItem(atual, visitados, linha);
        }
    }

    /**
     * Retira um item da sua lista e destrói os itens e listas que ele contém.
     * Campos de referência apontam para estruturas de outros donos e não são destruídos.
     */
    private destruirItem(item: any, visitados: Set<any>, linha: number): void {
        if (visitados.has(item)) return;
        visitados.add(item);

        const dono = item[LISTA_DONA];
        if (dono) this.desligar(dono, this.tipos.itemDaLista(dono[TIPO_ESTRUTURA])!, item);

        const tipo = item[TIPO_ESTRUTURA];
        const encadeamento = this.tipos.camposDeEncadeamento(tipo);
        for (const campo of this.tipos.raiz(tipo)?.campos ?? []) {
            if (campo.referencia || encadeamento.has(campo.nome)) continue;
            const valor = item[campo.nome];
            const tipoCampo = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
            if (this.tipos.itemDaLista(tipoCampo)) {
                this.destruirLista(valor, visitados, linha);
            } else if (this.eItemDeLista(tipoCampo)) {
                this.destruirItem(valor, visitados, linha);
                item[campo.nome] = undefined;
            }
        }
        item[DESTRUIDO] = linha;
    }

    async visitarDeclaracaoLimpe(declaracao: Limpe): Promise<any> {
        const alvo = declaracao.alvo;
        const valor = await this.avaliar(alvo);
        this.exigirNaoDestruido(valor, alvo, 'limpe');
        if (this.esvaziarLista(valor)) return null;

        let tipoDeclarado: string | undefined;
        let porReferencia = false;
        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const chave = this.chaveCampo(dono, alvo.campo);
            const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], chave);
            porReferencia = !!campo?.referencia || this.tipos.camposDeEncadeamento(dono[TIPO_ESTRUTURA]).has(chave);
            tipoDeclarado = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;

            // Campos simples recebem o valor inicial do campo, inclusive quantidades ("3 números").
            if (campo && !porReferencia && !this.eItemDeLista(tipoDeclarado) && !this.eItemDeLista(valor?.[TIPO_ESTRUTURA])) {
                dono[chave] = this.tipos.valorPadraoDoCampo(campo);
                return null;
            }
        } else {
            tipoDeclarado = this.resolverConceito(alvo).tipo;
        }

        // Itens de lista e estruturas apontadas por referências são limpos no lugar.
        const tipoDoValor = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
        if (tipoDoValor && (porReferencia || this.eItemDeLista(tipoDoValor))) {
            this.limparNoLugar(valor);
            return null;
        }
        if ((valor === undefined || valor === null) && (porReferencia || this.eItemDeLista(tipoDeclarado))) {
            return null; // Nada a limpar: o item ou a referência é inexistente.
        }

        await this.atribuirAoAlvo(alvo, this.valorVazio(valor, tipoDeclarado), declaracao.linha);
        return null;
    }

    /** Dá a cada campo de uma estrutura o seu valor inicial, sem mexer no encadeamento das listas. */
    private limparNoLugar(estrutura: any): void {
        const tipo = estrutura[TIPO_ESTRUTURA];
        const encadeamento = this.tipos.camposDeEncadeamento(tipo);
        for (const campo of this.tipos.raiz(tipo)?.campos ?? []) {
            if (!encadeamento.has(campo.nome)) estrutura[campo.nome] = this.tipos.valorPadraoDoCampo(campo);
        }
    }

    async visitarDeclaracaoEsvazie(declaracao: Esvazie): Promise<any> {
        const alvo = declaracao.alvo;

        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const chave = this.chaveCampo(dono, alvo.campo);
            const tipoDono = dono[TIPO_ESTRUTURA];

            this.exigirCampoAlteravel(alvo, dono, chave, 'esvaziado', declaracao.linha);

            const valor = dono[chave];
            if (this.esvaziarLista(valor)) return null;

            const campo = this.tipos.campo(tipoDono, chave);
            const tipoCampo = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
            dono[chave] = campo && !this.eItemDeLista(tipoCampo) && !this.eItemDeLista(valor?.[TIPO_ESTRUTURA])
                ? this.tipos.valorPadraoDoCampo(campo)
                : this.valorVazio(valor, tipoCampo);
            return null;
        }

        const conceito = this.resolverConceito(alvo);
        if (this.esvaziarLista(conceito.valor)) return null;
        conceito.valor = this.valorVazio(conceito.valor, conceito.tipo);
        return null;
    }

    private eItemDeLista(nomeTipo: string | undefined): boolean {
        return !!nomeTipo && this.tipos.derivaDe(nomeTipo, 'lista');
    }

    /**
     * Retira todos os itens de uma lista encadeada, que continua sendo a mesma lista.
     * @returns Se o valor era uma lista encadeada.
     */
    private esvaziarLista(valor: any): boolean {
        const item = valor !== null && typeof valor === 'object' ? this.tipos.itemDaLista(valor[TIPO_ESTRUTURA]) : undefined;
        if (!item) return false;

        for (let atual = valor[`primeiro ${item}`]; atual; atual = valor[`primeiro ${item}`]) {
            this.desligar(valor, item, atual);
        }
        return true;
    }

    /**
     * O valor de um conceito esvaziado: inexistente para itens de lista,
     * ou o valor inicial do seu tipo.
     */
    private valorVazio(valor: any, tipo: string | undefined): any {
        const tipoDoValor = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
        const nomeTipo = tipoDoValor ?? tipo;
        if (this.eItemDeLista(nomeTipo)) return undefined; // Itens de lista são referências.
        if (nomeTipo) return this.tipos.valorPadrao(nomeTipo);

        switch (typeof valor) {
            case 'number': return 0;
            case 'string': return '';
            case 'boolean': return false;
            default: return undefined;
        }
    }

    async visitarDeclaracaoConverta(declaracao: Converta): Promise<any> {
        const valor = await this.avaliar(declaracao.origem);
        const alvo = declaracao.alvo;
        this.exigirNaoDestruido(valor, declaracao.origem, 'converta');

        let tipoAlvo: string | undefined;
        let valorAtual: any;
        if (alvo instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const chave = this.chaveCampo(dono, alvo.campo);
            const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], chave);
            tipoAlvo = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
            valorAtual = dono[chave];
        } else {
            const conceito = this.resolverConceito(alvo);
            tipoAlvo = conceito.tipo;
            valorAtual = conceito.valor;
        }

        // Sem tipo declarado, vale o tipo do valor que o alvo já tem.
        const raiz = tipoAlvo ? this.tipos.raiz(tipoAlvo)?.nome : undefined;
        const destino = raiz ?? (typeof valorAtual === 'number' ? 'número' : typeof valorAtual === 'string' ? 'string' : typeof valorAtual === 'boolean' ? 'sinalizador' : undefined);

        const descricaoOrigem = this.descrever(declaracao.origem);
        const descricaoAlvo = this.descrever(alvo);
        const semConversao = () => new ErroEmTempoDeExecucao(
            undefined,
            `Não há conversão de "${descricaoOrigem}" para "${descricaoAlvo}"` +
            (tipoAlvo ? ` (do tipo "${tipoAlvo}")` : '') + `. ` +
            `Conversões entre números, textos e sinalizadores são da linguagem; para as demais, crie uma rotina, ` +
            `como "Rotina para que se converta um X para um Y:".`,
            declaracao.linha
        );

        let convertido: any;
        switch (destino) {
            case 'número':
            case 'byte':
                if (typeof valor === 'number') convertido = valor;
                else if (typeof valor === 'string') convertido = this.textoParaNumero(valor, descricaoOrigem, declaracao.linha);
                else throw semConversao();
                break;
            case 'string':
            case 'texto':
            case 'caractere':
                if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') {
                    convertido = this.exigirTexto(valor, declaracao.origem);
                } else throw semConversao();
                break;
            case 'sinalizador':
                if (typeof valor === 'boolean') convertido = valor;
                else if (typeof valor === 'string') convertido = ['s', 'sim', 'y', 'yes'].includes(valor.trim().toLowerCase());
                else throw semConversao();
                break;
            default: {
                // Entre estruturas aparentadas, como na cópia de memória do compilador original.
                const tipoDoValor = valor !== null && typeof valor === 'object' && !Array.isArray(valor) ? valor[TIPO_ESTRUTURA] : undefined;
                const tipoDestino = tipoAlvo ?? (valorAtual !== null && typeof valorAtual === 'object' ? valorAtual[TIPO_ESTRUTURA] : undefined);
                if (!tipoDoValor || !tipoDestino || !this.tipos.raiz(tipoDestino)?.campos) throw semConversao();
                if (this.tipos.ePorReferencia(tipoDoValor) || this.tipos.ePorReferencia(tipoDestino)) {
                    throw new ErroEmTempoDeExecucao(
                        undefined,
                        `Itens e listas não podem ser convertidos: são sempre os mesmos, e não cópias. Use "Atribua" para apontar para eles.`,
                        declaracao.linha
                    );
                }
                if (!this.estruturasAparentadas(tipoDoValor, tipoDestino)) {
                    throw new ErroEmTempoDeExecucao(
                        undefined,
                        `Não há conversão de "${descricaoOrigem}" (do tipo "${tipoDoValor}") para "${descricaoAlvo}" (do tipo "${tipoDestino}"): ` +
                        `um tipo não deriva do outro, nem os dois derivam de uma mesma estrutura. ` +
                        `Para convertê-los, crie uma rotina, como "Rotina para que se converta ${this.artigoIndefinido(tipoDoValor)} ${tipoDoValor} para ${this.artigoIndefinido(tipoDestino)} ${tipoDestino}:".`,
                        declaracao.linha
                    );
                }
                // Como em "Atribua", os campos que o valor não preenche conservam o que o alvo já tinha.
                const atual = valorAtual !== null && typeof valorAtual === 'object' && valorAtual[TIPO_ESTRUTURA] === tipoDestino ? valorAtual : undefined;
                convertido = tipoDoValor === tipoDestino ? this.clonarValor(valor) : this.copiarPorPosicao(this.clonarValor(valor), tipoDestino, atual);
            }
        }

        await this.atribuirAoAlvo(alvo, convertido, declaracao.linha);
        return null;
    }

    /**
     * Lê um número escrito em um texto: "42", "-3", "2,5", "2.5" ou "$4D2".
     * Um texto em branco vale 0, como na biblioteca original.
     */
    private textoParaNumero(texto: string, descricao: string, linha: number): number {
        const limpo = texto.trim();
        if (limpo === '') return 0;

        if (/^[+-]?\$[0-9a-f]+$/i.test(limpo)) {
            const negativo = limpo.startsWith('-');
            const valor = parseInt(limpo.replace(/^[+-]?\$/, ''), 16);
            return negativo ? -valor : valor;
        }

        if (/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(limpo)) {
            return Number(limpo.replace(',', '.'));
        }

        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${descricao}" vale "${texto}", que não é um número. ` +
            `Números são escritos com dígitos, sinal e casas decimais, como "-2,5", ou em hexadecimal, como "$4D2".`,
            linha
        );
    }

    async visitarDeclaracaoCrie(declaracao: Crie): Promise<any> {
        const alvo = declaracao.alvo;
        let tipo: string | undefined;
        if (alvo instanceof ReferenciaContexto) {
            tipo = this.resolverConceito(alvo).tipo;
        } else {
            const dono = await this.avaliarDonoDoCampo(alvo);
            const campo = this.tipos.campo(dono[TIPO_ESTRUTURA], this.chaveCampo(dono, alvo.campo));
            tipo = campo ? this.tipos.resolverPorPrefixo(campo.tipo ?? campo.nome)?.nome : undefined;
        }

        if (!tipo) {
            const descricao = this.descrever(alvo);
            throw new ErroEmTempoDeExecucao(
                undefined,
                `Não é possível criar "${descricao}": o seu tipo é desconhecido. ` +
                `Declare o tipo antes, como em "Um ${descricao} é uma lista com um nome."`,
                declaracao.linha
            );
        }

        await this.atribuirAoAlvo(alvo, this.tipos.valorPadrao(tipo), declaracao.linha);
        return null;
    }

    async visitarDeclaracaoAcrescente(declaracao: Acrescente): Promise<any> {
        await this.adicionarNaPonta(declaracao.valor, declaracao.alvo, 'fim', declaracao.linha);
        return null;
    }

    async visitarDeclaracaoAnteponha(declaracao: Anteponha): Promise<any> {
        await this.adicionarNaPonta(declaracao.valor, declaracao.alvo, 'início', declaracao.linha);
        return null;
    }

    /**
     * "Acrescente" e "Anteponha": põem um texto, um item ou os itens de outra lista
     * no fim ou no início de um texto ou de uma lista.
     */
    private async adicionarNaPonta(origem: Construto, alvo: ReferenciaContexto | AcessoPossessivo, ponta: 'fim' | 'início', linha: number): Promise<void> {
        const operacao = ponta === 'fim' ? 'acrescente' : 'anteponha';
        const valor = await this.avaliar(origem);
        const destino = await this.avaliar(alvo);

        // "Acrescente "!" ao nome.", "Anteponha "-" para a string.": concatena ao texto.
        if (typeof destino === 'string') {
            const texto = this.exigirTexto(valor, origem);
            await this.atribuirAoAlvo(alvo, ponta === 'fim' ? destino + texto : texto + destino, linha);
            return;
        }

        const item = this.exigirLista(destino, alvo, operacao);

        // Os itens de outra lista passam para esta, na mesma ordem, e a outra lista fica vazia.
        let novos: any[];
        if (this.tipos.itemDaLista(valor?.[TIPO_ESTRUTURA]) === item) {
            if (valor === destino) {
                throw new ErroEmTempoDeExecucao(undefined, `Uma lista não pode ser ${ponta === 'fim' ? 'acrescentada' : 'anteposta'} a si mesma.`, linha);
            }
            novos = [];
            for (let atual = valor[`primeiro ${item}`]; atual; atual = valor[`primeiro ${item}`]) {
                this.desligar(valor, item, atual);
                novos.push(atual);
            }
        } else {
            this.exigirItem(valor, origem, item, operacao);
            this.exigirItemLivre(valor, origem, linha);
            novos = [valor];
        }

        if (ponta === 'fim') {
            for (const novo of novos) this.ligar(destino, item, novo, destino[`último ${item}`], undefined);
        } else {
            for (const novo of novos.reverse()) this.ligar(destino, item, novo, undefined, destino[`primeiro ${item}`]);
        }
    }

    /**
     * "Insira" em textos: antes ou depois da posição de um caractere (a partir de 1)
     * ou da primeira ocorrência de um trecho.
     */
    private async inserirEmTexto(declaracao: Insira, texto: string): Promise<null> {
        const inserido = this.exigirTexto(await this.avaliar(declaracao.valor), declaracao.valor);
        const referencia = await this.avaliar(declaracao.referencia);
        const descricaoTexto = this.descrever(declaracao.alvo);
        const erro = (mensagem: string) => new ErroEmTempoDeExecucao(undefined, mensagem, declaracao.linha);

        let indice: number;
        if (typeof referencia === 'number') {
            if (!Number.isInteger(referencia) || referencia < 1 || referencia > texto.length) {
                throw erro(
                    `A posição ${referencia} não existe em "${descricaoTexto}", que tem ${texto.length} caractere${texto.length === 1 ? '' : 's'}. ` +
                    `As posições vão de 1 a ${texto.length}.`
                );
            }
            indice = declaracao.posicao === 'antes' ? referencia - 1 : referencia;
        } else if (typeof referencia === 'string') {
            if (referencia === '') throw erro(`O trecho que marca o lugar da inserção não pode ser vazio.`);
            const inicio = texto.indexOf(referencia);
            if (inicio < 0) throw erro(`"${descricaoTexto}" não contém "${referencia}".`);
            indice = declaracao.posicao === 'antes' ? inicio : inicio + referencia.length;
        } else {
            throw erro(
                `Em textos, "${declaracao.posicao === 'antes' ? 'antes de' : 'após'}" precisa de uma posição ou de um trecho, ` +
                `como em "antes de 3" ou "após "Olá"", e "${this.descrever(declaracao.referencia)}" não é nem um número nem um texto.`
            );
        }

        await this.atribuirAoAlvo(declaracao.alvo, texto.slice(0, indice) + inserido + texto.slice(indice), declaracao.linha);
        return null;
    }

    /**
     * Liga um item a uma lista entre dois itens vizinhos (`undefined` nas pontas).
     */
    private ligar(lista: any, item: string, novo: any, anterior: any, proximo: any): void {
        novo[`${item} anterior`] = anterior;
        novo[`próximo ${item}`] = proximo;
        if (anterior) anterior[`próximo ${item}`] = novo; else lista[`primeiro ${item}`] = novo;
        if (proximo) proximo[`${item} anterior`] = novo; else lista[`último ${item}`] = novo;
        novo[LISTA_DONA] = lista;
    }

    /** Desliga um item da lista em que está, religando os seus vizinhos. */
    private desligar(lista: any, item: string, valor: any): void {
        const anterior = valor[`${item} anterior`];
        const proximo = valor[`próximo ${item}`];
        if (anterior) anterior[`próximo ${item}`] = proximo; else lista[`primeiro ${item}`] = proximo;
        if (proximo) proximo[`${item} anterior`] = anterior; else lista[`último ${item}`] = anterior;
        valor[`${item} anterior`] = undefined;
        valor[`próximo ${item}`] = undefined;
        delete valor[LISTA_DONA];
    }

    async visitarDeclaracaoInsira(declaracao: Insira): Promise<any> {
        const lista = await this.avaliar(declaracao.alvo);
        if (typeof lista === 'string') return this.inserirEmTexto(declaracao, lista);
        const item = this.exigirLista(lista, declaracao.alvo, 'insira');
        const valor = await this.avaliar(declaracao.valor);
        const referencia = await this.avaliar(declaracao.referencia);

        this.exigirItem(referencia, declaracao.referencia, item, 'insira');
        if (referencia[LISTA_DONA] !== lista) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.referencia)}" não está em "${this.descrever(declaracao.alvo)}", ` +
                `então não é possível inserir ${declaracao.posicao === 'antes' ? 'antes' : 'depois'} dele.`,
                declaracao.linha
            );
        }

        // "Insira as páginas copiadas às páginas antes dessa página.": todos os itens
        // da outra lista passam para esta, na mesma ordem, e a outra lista fica vazia.
        let novos: any[];
        if (this.tipos.itemDaLista(valor?.[TIPO_ESTRUTURA]) === item) {
            if (valor === lista) {
                throw new ErroEmTempoDeExecucao(undefined, `Uma lista não pode ser inserida em si mesma.`, declaracao.linha);
            }
            novos = [];
            for (let atual = valor[`primeiro ${item}`]; atual; atual = valor[`primeiro ${item}`]) {
                this.desligar(valor, item, atual);
                novos.push(atual);
            }
        } else {
            this.exigirItem(valor, declaracao.valor, item, 'insira');
            this.exigirItemLivre(valor, declaracao.valor, declaracao.linha);
            novos = [valor];
        }

        let anterior = declaracao.posicao === 'antes' ? referencia[`${item} anterior`] : referencia;
        for (const novo of novos) {
            this.ligar(lista, item, novo, anterior, anterior ? anterior[`próximo ${item}`] : lista[`primeiro ${item}`]);
            anterior = novo;
        }
        return null;
    }

    async visitarDeclaracaoRemova(declaracao: Remova): Promise<any> {
        const lista = await this.avaliar(declaracao.lista);
        const item = this.exigirLista(lista, declaracao.lista, 'remova');
        const valor = await this.avaliar(declaracao.item);
        this.exigirItem(valor, declaracao.item, item, 'remova');

        if (valor[LISTA_DONA] !== lista) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `"${this.descrever(declaracao.item)}" não está em "${this.descrever(declaracao.lista)}".`,
                declaracao.linha
            );
        }

        this.desligar(lista, item, valor);
        return null;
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

    // ----------------------------------------------------------------------
    // Rotinas
    // ----------------------------------------------------------------------

    async visitarDeclaracaoRotina(declaracao: DefinicaoRotina): Promise<any> {
        return null; // As chamadas já apontam para as rotinas que correspondem a elas.
    }

    async visitarDeclaracaoChamada(declaracao: Chamada): Promise<any> {
        let candidatos = declaracao.candidatos;
        if (declaracao.alternativa) {
            // A biblioteca original escreve em código de máquina operações que aqui são comandos:
            // "atribua um número para uma word" é só "Decodifique". O comando nativo tem a vez.
            candidatos = candidatos.filter(candidato => !this.eRotinaDeMaquina(candidato.cabecalho.rotina));
            if (!(await this.algumCandidatoAceita(candidatos))) return await this.avaliar(declaracao.alternativa);
        }

        await this.executarRotina(candidatos, declaracao.linha);
        return null;
    }

    /**
     * Se a rotina só tem código de máquina, como as primitivas da biblioteca original.
     * @param rotina A rotina.
     * @returns Verdadeiro se todas as declarações do corpo forem "Decodifique".
     */
    private eRotinaDeMaquina(rotina: DefinicaoRotina): boolean {
        return rotina.corpo.length > 0 && rotina.corpo.every(declaracao => declaracao instanceof Decodifique);
    }

    async visitarExpressaoChamadaDecisor(expressao: ChamadaDecisor): Promise<boolean> {
        const decisao = await this.executarRotina(expressao.candidatos, expressao.linha);
        return expressao.negada ? !decisao : decisao;
    }

    async visitarDeclaracaoDiga(declaracao: Diga): Promise<any> {
        throw new SinalDiga(declaracao.valor);
    }

    /**
     * Verifica se um valor pode ser passado para um parâmetro do tipo informado.
     * Valores ainda indefinidos e tipos desconhecidos são aceitos.
     */
    private compativel(valor: any, nomeTipo: string): boolean {
        if (valor === undefined || valor === null) return true;

        const tipo = this.tipos.resolverPorPrefixo(nomeTipo);
        const raiz = tipo ? this.tipos.raiz(tipo.nome) : undefined;
        if (!tipo || !raiz) return true;

        if (raiz.campos) {
            if (typeof valor !== 'object' || Array.isArray(valor)) return false;
            const tipoDoValor = valor[TIPO_ESTRUTURA];
            return !tipoDoValor || this.tipos.derivaDe(tipoDoValor, tipo.nome);
        }

        switch (raiz.nome) {
            case 'número':
            case 'byte':
                return typeof valor === 'number';
            case 'string':
            case 'texto':
            case 'caractere':
                return typeof valor === 'string';
            case 'sinalizador':
                return typeof valor === 'boolean';
            case 'estrutura':
                return typeof valor === 'object';
            default:
                return true;
        }
    }

    /**
     * O valor atual de um argumento, sem criar conceitos que ainda não existem.
     * Um conceito que ainda não existe é verificado pelo valor inicial do seu tipo.
     */
    private async valorParaVerificacao(argumento: Construto, nomeTipoParametro?: string): Promise<any> {
        if (argumento instanceof FracaoLiteral && nomeTipoParametro) {
            const estrutura = this.fracaoComoEstrutura(argumento, nomeTipoParametro);
            if (estrutura) return estrutura;
        }

        if (argumento instanceof ReferenciaContexto) {
            const existente = this.procurarConceito(argumento);
            if (existente) return existente.valor;

            const tipo = this.tipos.resolverPorPrefixo(argumento.tipoDeclarado ?? argumento.nome);
            return tipo ? this.tipos.valorPadrao(tipo.nome) : undefined;
        }

        return await this.avaliar(argumento);
    }

    /**
     * Escolhe, entre as rotinas que correspondem à frase, a que aceita os argumentos.
     * Se mais de uma aceita, vale a mais específica: a de parâmetros mais próximos dos tipos
     * dos argumentos. Com "desenhe uma caixa" e "desenhe uma caixa arredondada", uma caixa
     * arredondada vai para a segunda, embora também seja uma caixa.
     */
    private async escolherCandidato(candidatos: CandidatoChamada[], linha: number): Promise<CandidatoChamada> {
        let escolhido: CandidatoChamada | undefined;
        let menorDistancia = Infinity;
        for (const candidato of candidatos) {
            const distancia = await this.distanciaDosArgumentos(candidato);
            if (distancia < menorDistancia) {
                escolhido = candidato;
                menorDistancia = distancia;
            }
        }
        if (escolhido) return escolhido;

        // Nenhuma rotina aceita os argumentos: explica pelo primeiro parâmetro incompatível.
        const candidato = candidatos[0];
        for (let i = 0; i < candidato.argumentos.length; i++) {
            const parametro = candidato.cabecalho.parametros[i];
            const valor = await this.valorParaVerificacao(candidato.argumentos[i], parametro.tipo);
            if (!this.compativel(valor, parametro.tipo)) {
                const tipoDoValor = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
                throw new ErroEmTempoDeExecucao(
                    undefined,
                    `A rotina "${candidato.cabecalho.texto}" espera ${this.artigoIndefinido(parametro.tipo)} ${parametro.tipo}, ` +
                    `e "${this.descrever(candidato.argumentos[i])}" ${tipoDoValor ? `é ${this.artigoIndefinido(tipoDoValor)} ${tipoDoValor}` : `é ${this.descreverValorDeGlobal(valor).toLowerCase()}`}.`,
                    linha
                );
            }
        }
        return candidato;
    }

    /**
     * "um" ou "uma" antes do nome de um tipo. Para tipos do programa, vale o artigo da definição
     * ("Uma cor é ..."); para os da linguagem, a terminação do nome: "uma string", "um número".
     */
    private artigoIndefinido(tipo: string): string {
        const definicao = this.tipos.obter(tipo);
        if (definicao?.feminino !== undefined) return definicao.feminino ? 'uma' : 'um';
        const substantivo = tipo.split(' ')[0];
        return /a$|ção$|dade$|gem$|string$/.test(substantivo) ? 'uma' : 'um';
    }

    /**
     * Quão longe os tipos dos argumentos estão dos tipos dos parâmetros de uma rotina,
     * em passos de tipo base: 0 quando são os mesmos tipos. `Infinity` se algum não for aceito.
     */
    private async distanciaDosArgumentos(candidato: CandidatoChamada): Promise<number> {
        let distancia = 0;
        for (let i = 0; i < candidato.argumentos.length; i++) {
            const nomeTipo = candidato.cabecalho.parametros[i].tipo;
            const valor = await this.valorParaVerificacao(candidato.argumentos[i], nomeTipo);
            if (!this.compativel(valor, nomeTipo)) return Infinity;
            // Uma fração literal prefere um parâmetro fração a um número: "Vire 1/4." vai para "vire uma fração".
            if (candidato.argumentos[i] instanceof FracaoLiteral && typeof valor === 'number') distancia += PROFUNDIDADE_DESCONHECIDA;

            const tipoDoValor = valor !== null && typeof valor === 'object' ? valor[TIPO_ESTRUTURA] : undefined;
            if (!tipoDoValor) continue;
            const tipo = this.tipos.resolverPorPrefixo(nomeTipo);
            // Parâmetros de tipo desconhecido aceitam tudo, mas perdem para os de tipo conhecido.
            distancia += tipo ? this.tipos.passosAte(tipoDoValor, tipo.nome) : PROFUNDIDADE_DESCONHECIDA;
        }
        return distancia;
    }

    private async aceitaArgumentos(candidato: CandidatoChamada): Promise<boolean> {
        for (let i = 0; i < candidato.argumentos.length; i++) {
            const nomeTipo = candidato.cabecalho.parametros[i].tipo;
            const valor = await this.valorParaVerificacao(candidato.argumentos[i], nomeTipo);
            if (!this.compativel(valor, nomeTipo)) return false;
        }
        return true;
    }

    private async algumCandidatoAceita(candidatos: CandidatoChamada[]): Promise<boolean> {
        for (const candidato of candidatos) {
            if (await this.aceitaArgumentos(candidato)) return true;
        }
        return false;
    }

    /**
     * Liga um argumento a um parâmetro. Como em Plain English, a passagem é por referência:
     * se a rotina altera o parâmetro, o conceito ou campo de quem chamou também muda.
     */
    private async vincularArgumento(argumento: Construto, nomeParametro: string, nomeTipoParametro?: string): Promise<Conceito> {
        if (argumento instanceof FracaoLiteral && nomeTipoParametro) {
            const estrutura = this.fracaoComoEstrutura(argumento, nomeTipoParametro);
            if (estrutura) return { nome: nomeParametro, valor: estrutura };
        }

        if (argumento instanceof ReferenciaContexto) {
            return this.resolverConceito(argumento); // O mesmo conceito, com outro nome.
        }

        if (argumento instanceof AcessoPossessivo) {
            const dono = await this.avaliarDonoDoCampo(argumento);
            const campo = this.chaveCampo(dono, argumento.campo);
            return {
                nome: nomeParametro,
                get valor() { return dono[campo]; },
                set valor(novoValor: any) { dono[campo] = novoValor; },
            };
        }

        return { nome: nomeParametro, valor: this.clonarValor(await this.avaliar(argumento)) };
    }

    /**
     * Executa a rotina escolhida entre os candidatos.
     * @returns A decisão, em funções; `null` em rotinas.
     */
    private async executarRotina(candidatos: CandidatoChamada[], linha: number): Promise<any> {
        const candidato = await this.escolherCandidato(candidatos, linha);
        const { cabecalho } = candidato;

        const contexto: { [nome: string]: Conceito } = {};
        for (let i = 0; i < cabecalho.parametros.length; i++) {
            contexto[cabecalho.parametros[i].nome] = await this.vincularArgumento(candidato.argumentos[i], cabecalho.parametros[i].nome, cabecalho.parametros[i].tipo);
        }

        return await this.executarCorpoDaRotina(cabecalho, contexto, linha);
    }

    /**
     * Executa o corpo da rotina de um cabeçalho, com os parâmetros já vinculados.
     * @param cabecalho O cabeçalho da rotina.
     * @param contexto Os conceitos dos parâmetros, pelos seus nomes.
     * @param linha A linha da chamada, para os erros.
     * @returns A decisão, em funções; `null` em rotinas.
     */
    private async executarCorpoDaRotina(cabecalho: Cabecalho, contexto: { [nome: string]: Conceito }, linha: number): Promise<any> {
        if (this.chamadasAninhadas >= this.limiteChamadasAninhadas) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `Limite de ${this.limiteChamadasAninhadas} chamadas aninhadas atingido. Verifique se a rotina "${cabecalho.texto}" chama a si mesma sem parar.`,
                linha
            );
        }

        this.chamadasAninhadas++;
        this.pilhaEscoposExecucao.empilhar({
            declaracoes: cabecalho.rotina.corpo,
            declaracaoAtual: 0,
            espacoVariaveis: new EspacoVariaveis(),
            contexto,
            finalizado: false,
            tipo: 'funcao',
            emLacoRepeticao: false
        });

        try {
            const resultado = await this.executarUltimoEscopo();
            if (resultado instanceof SinalDiga) return resultado.valor;
            return cabecalho.rotina.eFuncao ? false : null; // Funções sem "Diga" decidem "não".
        } finally {
            this.chamadasAninhadas--;
        }
    }

    async visitarDeclaracaoSe(declaracao: Se): Promise<any> {
        if (!(await this.avaliar(declaracao.condicao))) return null;

        for (const declaracaoCorpo of declaracao.corpo) {
            await this.executar(declaracaoCorpo);
        }

        return null;
    }

    async visitarDeclaracaoItere(declaracao: Itere): Promise<any> {
        return null; // Apenas marca o início da repetição.
    }

    async visitarDeclaracaoReitere(declaracao: Reitere): Promise<any> {
        this.repeticoesExecutadas++;
        if (this.repeticoesExecutadas > this.limiteRepeticoes) {
            throw new ErroEmTempoDeExecucao(
                undefined,
                `Limite de ${this.limiteRepeticoes} repetições atingido. Verifique se a repetição tem um "Pare" alcançável.`,
                declaracao.linha
            );
        }

        throw new SinalReitere();
    }

    async visitarDeclaracaoPare(declaracao: Pare): Promise<any> {
        throw new SinalPare();
    }

    async visitarDeclaracaoRetorne(declaracao: Retorne): Promise<any> {
        throw new SinalRetorne();
    }

    private eVazio(valor: any): boolean {
        if (valor === undefined || valor === null || valor === '') return true;
        if (Array.isArray(valor)) return valor.length === 0;
        const item = typeof valor === 'object' ? this.tipos.itemDaLista(valor[TIPO_ESTRUTURA]) : undefined;
        if (item) return valor[`primeiro ${item}`] === undefined; // "Se os vértices estiverem vazios"
        return false;
    }

    /**
     * Igualdade estrutural: estruturas são iguais quando todos os seus campos são iguais.
     * Campos de referência são iguais apenas se apontam para a mesma estrutura.
     */
    private saoIguais(esquerda: any, direita: any, semAcentos = false): boolean {
        if (esquerda === direita) return true;
        // "Se a fração for 1/1": a fração da biblioteca comparada com um número.
        if (typeof esquerda === 'number' || typeof direita === 'number') {
            const numeroDaEsquerda = typeof esquerda === 'number' ? esquerda : this.quocienteDaFracao(esquerda);
            const numeroDaDireita = typeof direita === 'number' ? direita : this.quocienteDaFracao(direita);
            if (numeroDaEsquerda !== undefined && numeroDaDireita !== undefined) return numeroDaEsquerda === numeroDaDireita;
        }
        if (typeof esquerda === 'string' && typeof direita === 'string') {
            return textoComparavel(esquerda, semAcentos) === textoComparavel(direita, semAcentos);
        }
        if (esquerda === null || direita === null || typeof esquerda !== 'object' || typeof direita !== 'object') return false;
        // Itens e listas encadeadas são iguais apenas a si mesmos.
        if (this.tipos.ePorReferencia(esquerda[TIPO_ESTRUTURA]) || this.tipos.ePorReferencia(direita[TIPO_ESTRUTURA])) return false;

        if (Array.isArray(esquerda) || Array.isArray(direita)) {
            return Array.isArray(esquerda) && Array.isArray(direita) &&
                esquerda.length === direita.length &&
                esquerda.every((item, i) => this.saoIguais(item, direita[i], semAcentos));
        }

        const chaves = Object.keys(esquerda);
        if (chaves.length !== Object.keys(direita).length) return false;

        const referencias = this.tipos.camposReferencia(esquerda[TIPO_ESTRUTURA]);
        return chaves.every(chave =>
            Object.prototype.hasOwnProperty.call(direita, chave) &&
            (referencias.has(chave) ? esquerda[chave] === direita[chave] : this.saoIguais(esquerda[chave], direita[chave], semAcentos))
        );
    }

    /**
     * Texto de uma estrutura. Campos de referência aparecem como
     * "(referência a <tipo>)", o que evita repetições sem fim quando
     * estruturas apontam umas para as outras. Campos inexistentes aparecem como null.
     */
    private estruturaParaTexto(estrutura: any): string {
        const tipos = this.tipos;
        const itensDaLista = (lista: any, item: string) => {
            const itens: any[] = [];
            for (let atual = lista[`primeiro ${item}`]; atual && itens.length < 100_000; atual = atual[`próximo ${item}`]) {
                itens.push(atual);
            }
            return itens;
        };

        return JSON.stringify(estrutura, function (this: any, chave: string, valor: any) {
            // Listas encadeadas são escritas como a sequência dos seus itens,
            // e os itens, sem os campos que os encadeiam.
            const item = valor !== null && typeof valor === 'object' ? tipos.itemDaLista(valor[TIPO_ESTRUTURA]) : undefined;
            if (item) return itensDaLista(valor, item);
            if (chave !== '' && tipos.camposDeEncadeamento(this?.[TIPO_ESTRUTURA]).has(chave)) return undefined;
            if (chave !== '' && valor !== null && typeof valor === 'object' && valor[DESTRUIDO] !== undefined) {
                return `(${valor[TIPO_ESTRUTURA]} destruído)`;
            }
            if (chave !== '' && tipos.camposReferencia(this?.[TIPO_ESTRUTURA]).has(chave) && valor !== null && typeof valor === 'object') {
                return `(referência a ${valor[TIPO_ESTRUTURA] ?? 'estrutura'})`;
            }
            return valor === undefined ? null : valor;
        });
    }

    async visitarExpressaoCondicao(expressao: Condicao): Promise<boolean> {
        const esquerda = await this.avaliar(expressao.esquerda);
        const direita = expressao.direita ? await this.avaliar(expressao.direita) : undefined;
        // Textos são comparados sem diferenciar maiúsculas de minúsculas, como na biblioteca original.
        const semAcentos = expressao.ignorarAcentos;
        const comparavel = (valor: any) => typeof valor === 'string' ? textoComparavel(valor, semAcentos) : valor;

        let resultado: boolean;
        switch (expressao.operador) {
            case 'igual':
                resultado = this.saoIguais(esquerda, direita, semAcentos);
                break;
            case 'diferente':
                resultado = !this.saoIguais(esquerda, direita, semAcentos);
                break;
            case 'menor':
                resultado = comparavel(esquerda) < comparavel(direita);
                break;
            case 'maior':
                resultado = comparavel(esquerda) > comparavel(direita);
                break;
            case 'menorOuIgual':
                resultado = comparavel(esquerda) <= comparavel(direita);
                break;
            case 'maiorOuIgual':
                resultado = comparavel(esquerda) >= comparavel(direita);
                break;
            case 'entre':
                const valor = comparavel(esquerda);
                const inicio = comparavel(direita);
                if (!expressao.direitaFinal) throw new ErroEmTempoDeExecucao(undefined, 'A condição "entre" precisa de dois limites.', expressao.linha);
                const fim = comparavel(await this.avaliar(expressao.direitaFinal));
                const [minimo, maximo] = inicio <= fim ? [inicio, fim] : [fim, inicio];
                resultado = valor >= minimo && valor <= maximo;
                break;
            case 'vazio':
                resultado = this.eVazio(esquerda);
                break;
            case 'inexistente':
                resultado = esquerda === undefined || esquerda === null;
                break;
            case 'ativo':
                resultado = esquerda === true;
                break;
            case 'inativo':
                resultado = esquerda !== true;
                break;
            case 'comeca':
            case 'termina': {
                const texto = textoComparavel(this.exigirTextoNaCondicao(esquerda, expressao.esquerda, expressao.operador === 'comeca' ? 'começa com' : 'termina com'), semAcentos);
                const trecho = textoComparavel(this.exigirTexto(direita, expressao.direita!), semAcentos);
                resultado = expressao.operador === 'comeca' ? texto.startsWith(trecho) : texto.endsWith(trecho);
                break;
            }
            case 'contem':
                resultado = this.contem(esquerda, expressao.esquerda, direita, expressao.direita!, 'contém', semAcentos);
                break;
            case 'contido':
                resultado = this.contem(direita, expressao.direita!, esquerda, expressao.esquerda, 'estiver em', semAcentos);
                break;
        }

        return expressao.negada ? !resultado : resultado;
    }

    private exigirTextoNaCondicao(valor: any, construto: Construto, operacao: string): string {
        if (typeof valor === 'string') return valor;
        throw new ErroEmTempoDeExecucao(
            undefined,
            `"${this.descrever(construto)}" não é um texto, então não pode ser usado em "${operacao}".`,
            construto.linha
        );
    }

    /**
     * Se um texto contém um trecho, ou se uma lista encadeada contém um item.
     */
    private contem(recipiente: any, construtoRecipiente: Construto, conteudo: any, construtoConteudo: Construto, operacao: string, semAcentos: boolean): boolean {
        const item = recipiente !== null && typeof recipiente === 'object' ? this.tipos.itemDaLista(recipiente[TIPO_ESTRUTURA]) : undefined;
        if (item) {
            if (conteudo === undefined || conteudo === null) return false;
            this.exigirItem(conteudo, construtoConteudo, item, operacao);
            return conteudo[LISTA_DONA] === recipiente;
        }

        const texto = this.exigirTextoNaCondicao(recipiente, construtoRecipiente, operacao);
        return textoComparavel(texto, semAcentos).includes(textoComparavel(this.exigirTexto(conteudo, construtoConteudo), semAcentos));
    }

    async visitarExpressaoAcessoPossessivo(expressao: AcessoPossessivo): Promise<any> {
        // "a quantidade de caracteres desta string": o tamanho de um texto.
        if (expressao.campo === 'quantidade de caracteres') {
            const dono = await this.avaliar(expressao.dono);
            if (typeof dono === 'string') return dono.length;
        }

        const dono = await this.avaliarDonoDoCampo(expressao);
        return dono[this.chaveCampo(dono, expressao.campo)];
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
        if (typeof objeto === 'object') return this.estruturaParaTexto(objeto);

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

    private contemReitere(declaracao: Declaracao): boolean {
        if (declaracao instanceof Reitere) return true;
        if (declaracao instanceof Se) return declaracao.corpo.some(d => d instanceof Reitere);
        return false;
    }

    /**
     * Índice do "Itere" mais próximo antes de `indice`, ou -1 (início das declarações).
     */
    private indiceItereAnterior(declaracoes: Declaracao[], indice: number): number {
        for (let i = indice - 1; i >= 0; i--) {
            if (declaracoes[i] instanceof Itere) return i;
        }

        return -1;
    }

    /**
     * Índice da última declaração que contém um "Reitere", ou -1 se não houver nenhuma.
     */
    private indiceUltimoReitere(declaracoes: Declaracao[]): number {
        for (let i = declaracoes.length - 1; i >= 0; i--) {
            if (this.contemReitere(declaracoes[i])) return i;
        }

        return -1;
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
                try {
                    retornoExecucao = await this.executar(ultimoEscopo.declaracoes[ultimoEscopo.declaracaoAtual]);
                } catch (sinal: any) {
                    if (sinal instanceof SinalReitere) {
                        // O laço incrementa o índice, então a execução continua logo após o "Itere".
                        ultimoEscopo.declaracaoAtual = this.indiceItereAnterior(ultimoEscopo.declaracoes, ultimoEscopo.declaracaoAtual);
                        continue;
                    }

                    if (sinal instanceof SinalPare) {
                        const ultimoReitere = this.indiceUltimoReitere(ultimoEscopo.declaracoes);
                        if (ultimoReitere < ultimoEscopo.declaracaoAtual) break; // Nenhum "Reitere" adiante: encerra.
                        // O laço incrementa o índice, então a execução continua logo após o último "Reitere".
                        ultimoEscopo.declaracaoAtual = ultimoReitere;
                        continue;
                    }

                    if (sinal instanceof SinalRetorne) break;

                    if (sinal instanceof SinalDiga) {
                        retornoExecucao = sinal;
                        break;
                    }

                    throw sinal;
                }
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

    /**
     * Como no compilador original, a rotina principal ("Rotina para que se execute o programa:")
     * é executada automaticamente, depois das declarações de alto nível.
     * @param declaracoes As declarações de alto nível.
     * @returns As declarações, seguidas da chamada à rotina principal, se houver uma.
     */
    private comChamadaPrincipal(declaracoes: Declaracao[]): Declaracao[] {
        const principal = declaracoes.find((declaracao): declaracao is DefinicaoRotina =>
            declaracao instanceof DefinicaoRotina && declaracao.ePrincipal);
        if (!principal) return declaracoes;

        const cabecalho = principal.cabecalhos.find(cabecalho =>
            cabecalho.unidades.every(unidade => unidade.tipo === 'palavra')) ?? principal.cabecalhos[0];
        return [...declaracoes, new Chamada(principal.linha, [{ cabecalho, argumentos: [] }])];
    }

    async interpretar(declaracoes: Declaracao[]): Promise<any> {
        this.erros = [];
        this.rotinasDoPrograma = declaracoes.filter((declaracao): declaracao is DefinicaoRotina => declaracao instanceof DefinicaoRotina);
        this.repeticoesExecutadas = 0;
        this.chamadasAninhadas = 0;

        // Tipos podem ser usados antes de serem definidos, como em uma conversa
        // em que um termo é explicado depois de mencionado. Por isso todos os
        // axiomas e estruturas são registrados antes da execução.
        for (const declaracao of declaracoes) {
            if (declaracao instanceof Axioma || declaracao instanceof Estrutura) {
                this.registrarTipo(declaracao);
            }
        }

        // Estruturas derivadas herdam os campos dos seus tipos base, que podem ter sido definidos
        // depois delas ou também ser derivados: registra de novo até que nada mude.
        const derivadas = declaracoes.filter((declaracao): declaracao is Estrutura =>
            declaracao instanceof Estrutura && !['estrutura', 'lista'].includes(declaracao.nomeBase));
        for (let passada = 0; passada < derivadas.length; passada++) {
            const antes = derivadas.map(declaracao => this.tipos.obter(declaracao.nome)?.campos?.length);
            derivadas.forEach(declaracao => this.registrarTipo(declaracao));
            if (derivadas.every((declaracao, i) => this.tipos.obter(declaracao.nome)?.campos?.length === antes[i])) break;
        }

        // Com todos os tipos definidos, os derivados de itens ganham as suas listas,
        // mesmo quando o tipo base vem depois: "Um valor literal é uma variável." antes de "Uma variável é uma lista com".
        for (const declaracao of declaracoes) {
            if (declaracao instanceof Axioma || declaracao instanceof Estrutura) this.definirListasSeForItem(declaracao.nome);
        }

        const escopoExecucao: EscopoExecucao = {
            declaracoes: this.comChamadaPrincipal(declaracoes),
            declaracaoAtual: 0,
            espacoVariaveis: new EspacoVariaveis(),
            contexto: {},
            finalizado: false,
            tipo: 'outro',
            emLacoRepeticao: false
        };

        this.pilhaEscoposExecucao.empilhar(escopoExecucao);

        try {
            // Os tipos próprios de variáveis globais ("O mouse é uma estrutura com ...") dependem
            // dos demais tipos, que já estão registrados.
            for (const declaracao of declaracoes) {
                if (declaracao instanceof Global && declaracao.tipoProprio) this.registrarTipoProprio(declaracao);
            }

            // Como no compilador original, as variáveis globais existem antes da execução,
            // na ordem em que foram declaradas.
            for (const declaracao of declaracoes) {
                if (declaracao instanceof Global) await this.definirGlobal(declaracao);
            }

            const retornoOuErro = await this.executarUltimoEscopo();
            if (retornoOuErro instanceof ErroEmTempoDeExecucao) {
                this.erros.push(retornoOuErro);
            }
        } catch (erro: any) {
            // Erros nas declarações já foram registrados, com a linha, por "executarUltimoEscopo".
            if (!this.erros.some(registrado => registrado.erroInterno === erro)) {
                // Erros nas variáveis globais e nos tipos trazem a linha da declaração.
                this.erros.push({
                    erroInterno: erro,
                    linha: erro?.linha ?? -1,
                    hashArquivo: -1,
                });
            }
        }
    }
}
