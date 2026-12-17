import { Binario } from "../construtos/binario";
import { Construto } from "../construtos/construto";
import { FracaoLiteral } from "../construtos/fracao-literal";
import { Literal } from "../construtos/literal";
import { QuantidadeComUnidade } from "../construtos/quantidade-com-unidade";
import { Unario } from "../construtos/unario";
import { Axioma } from "../declaracoes/axioma";
import { Declaracao } from "../declaracoes/declaracao";
import { CampoEstrutura, Estrutura } from "../declaracoes/estrutura";
import { Global } from "../declaracoes/global";
import { InformacaoTipoInterface } from "../interfaces/informacao-tipo-interface";
import { VariavelGlobalResolvidaInterface } from "../interfaces/variavel-global-resolvida-interface";
import { pluraisDoTipo } from "../interpretador/registro-tipos";

export interface ResultadoPrePassagem {
    tipos: Map<string, InformacaoTipoInterface>;
    globais: Map<string, VariavelGlobalResolvidaInterface>;
    erros: string[];
}

/**
 * Executa a pré-passagem estática de resolução de tipos, escalas,
 * detecção de ciclos e inicialização constante de variáveis globais.
 */
export class ResolvedorPrePassagem {
    private tipos: Map<string, InformacaoTipoInterface> = new Map();
    private globais: Map<string, VariavelGlobalResolvidaInterface> = new Map();
    private erros: string[] = [];
    private declaracoesTipos: Map<string, Axioma | Estrutura> = new Map();

    /**
     * Executa a pré-passagem completa sobre a lista de declarações da AST.
     * @param declaracoes Declarações de nível superior produzidas pelo avaliador sintático.
     * @returns Mapas de tipos resolvidos, globais resolvidas e eventuais erros semânticos.
     */
    resolver(declaracoes: Declaracao[]): ResultadoPrePassagem {
        this.tipos.clear();
        this.globais.clear();
        this.erros = [];
        this.declaracoesTipos.clear();

        this.semearTiposPrimitivos();
        this.coletarDeclaracoesTipos(declaracoes);
        this.resolverTodosOsTipos();
        this.resolverGlobais(declaracoes);

        return {
            tipos: new Map(this.tipos),
            globais: new Map(this.globais),
            erros: [...this.erros]
        };
    }

    /**
     * Registra os tipos primitivos básicos e seus tamanhos em bytes.
     */
    private semearTiposPrimitivos(): void {
        const primitivos: Array<[string, number, number, boolean]> = [
            ['número', 4, 4, true],
            ['byte', 1, 1, true],
            ['caractere', 1, 1, false],
            ['bandeira', 1, 1, false],
            ['fração', 8, 4, true],
            ['string', 8, 4, false],
            ['texto', 8, 4, false],
            ['ponteiro', 4, 4, false],
            ['estrutura', 0, 4, false],
            ['lista', 8, 4, false]
        ];

        for (const [nome, bytes, alinhamento, ehNumerico] of primitivos) {
            this.tipos.set(nome, {
                nome,
                plural: pluraisDoTipo(nome)[0] ?? `${nome}s`,
                comprimentoBytes: bytes,
                alinhamento,
                ehNumerico
            });
        }
    }

    /**
     * Coleta todas as declarações de Axioma, Estrutura e tipos próprios de globais.
     * @param declaracoes Lista de declarações do programa.
     */
    private coletarDeclaracoesTipos(declaracoes: Declaracao[]): void {
        for (const decl of declaracoes) {
            if (decl instanceof Axioma) {
                this.declaracoesTipos.set(decl.nome.toLowerCase(), decl);
            } else if (decl instanceof Estrutura) {
                this.declaracoesTipos.set(decl.nome.toLowerCase(), decl);
            } else if (decl instanceof Global && decl.tipoProprio) {
                this.declaracoesTipos.set(decl.tipoProprio.nome.toLowerCase(), decl.tipoProprio);
            }
        }
    }

    /**
     * Resolve todos os tipos coletados, calculando tamanho em bytes, escalas e detectando ciclos.
     */
    private resolverTodosOsTipos(): void {
        const visitando = new Set<string>();
        for (const nome of this.declaracoesTipos.keys()) {
            this.resolverTipo(nome, visitando);
        }
    }

    /**
     * Resolve um tipo específico recursivamente, detectando definições cíclicas inválidas.
     * @param nome Nome do tipo em minúsculas.
     * @param visitando Conjunto de tipos atualmente na pilha de resolução.
     * @returns Informações do tipo resolvido, ou `undefined` se desconhecido.
     */
    private resolverTipo(nome: string, visitando: Set<string>): InformacaoTipoInterface | undefined {
        const chave = nome.toLowerCase();
        const jaResolvido = this.tipos.get(chave);
        if (jaResolvido) return jaResolvido;

        if (visitando.has(chave)) {
            this.erros.push(`Definição recursiva encontrada no tipo '${chave}'.`);
            return undefined;
        }

        const decl = this.declaracoesTipos.get(chave);
        if (!decl) return undefined;

        visitando.add(chave);

        let resultado: InformacaoTipoInterface | undefined;
        if (decl instanceof Axioma) {
            resultado = this.resolverAxioma(decl, visitando);
        } else {
            resultado = this.resolverEstrutura(decl, visitando);
        }

        visitando.delete(chave);

        if (resultado) {
            this.tipos.set(chave, resultado);
        }
        return resultado;
    }

    /**
     * Resolve um Axioma (tipo derivado, ponteiro ou unidade escalar).
     * @param decl Declaração de axioma.
     * @param visitando Pilha atual de resolução de tipos.
     */
    private resolverAxioma(decl: Axioma, visitando: Set<string>): InformacaoTipoInterface {
        const nome = decl.nome.toLowerCase();
        const nomeBase = decl.nomeBase.toLowerCase();

        if (decl.apontaPara) {
            return {
                nome,
                plural: pluraisDoTipo(nome)[0] ?? `${nome}s`,
                tipoBase: 'ponteiro',
                comprimentoBytes: 4,
                alinhamento: 4,
                ehNumerico: false,
                apontaPara: decl.apontaPara.toLowerCase()
            };
        }

        const infoBase = this.resolverTipo(nomeBase, visitando);
        const ehNumerico = infoBase ? infoBase.ehNumerico : false;

        if (decl.escala !== undefined) {
            if (decl.escala === 0) {
                this.erros.push(`Impossível utilizar 0 como razão de escala no tipo '${nome}'.`);
            }
            if (infoBase && !ehNumerico) {
                this.erros.push(`Proporções e escalas de medida só devem ser utilizadas em tipos de dados numéricos ('${nome}').`);
            }
        }

        return {
            nome,
            plural: pluraisDoTipo(nome)[0] ?? `${nome}s`,
            tipoBase: nomeBase,
            comprimentoBytes: infoBase ? infoBase.comprimentoBytes : 4,
            alinhamento: infoBase ? infoBase.alinhamento : 4,
            ehNumerico,
            razaoDeEscala: decl.escala !== undefined && decl.escala !== 0
                ? { numerador: decl.escala, denominador: 1 }
                : undefined
        };
    }

    /**
     * Resolve uma Estrutura e soma os tamanhos de seus campos não sobrepostos.
     * @param decl Declaração de estrutura.
     * @param visitando Pilha atual de resolução de tipos.
     */
    private resolverEstrutura(decl: Estrutura, visitando: Set<string>): InformacaoTipoInterface {
        const nome = decl.nome.toLowerCase();
        const nomeBase = decl.nomeBase.toLowerCase();
        const infoBase = this.resolverTipo(nomeBase, visitando);

        let comprimentoBytes = infoBase ? infoBase.comprimentoBytes : 0;
        let alinhamento = infoBase ? infoBase.alinhamento : 4;

        for (const campo of decl.campos) {
            if (campo.sob) {
                continue;
            }

            if (campo.referencia) {
                comprimentoBytes += 4;
                continue;
            }

            const tipoCampo = (campo.tipo ?? this.inferirTipoDoCampo(campo)).toLowerCase();
            if (visitando.has(tipoCampo)) {
                this.erros.push(`Encontrada uma definição recursiva no campo '${campo.nome}' do tipo '${nome}'.`);
                continue;
            }

            const infoCampo = this.resolverTipo(tipoCampo, visitando);
            const tamanhoCampo = infoCampo ? infoCampo.comprimentoBytes : 4;
            const quantidade = campo.quantidade ?? 1;
            comprimentoBytes += tamanhoCampo * quantidade;
            if (infoCampo && infoCampo.alinhamento > alinhamento) {
                alinhamento = infoCampo.alinhamento;
            }
        }

        return {
            nome,
            plural: pluraisDoTipo(nome)[0] ?? `${nome}s`,
            tipoBase: nomeBase,
            comprimentoBytes,
            alinhamento,
            ehNumerico: false,
            campos: [...decl.campos]
        };
    }

    /**
     * Infere o nome do tipo de um campo quando "denominado" não foi usado.
     * @param campo Campo da estrutura.
     */
    private inferirTipoDoCampo(campo: CampoEstrutura): string {
        return campo.nome.split(/\s+/)[0] ?? 'número';
    }

    /**
     * Resolve variáveis globais, calculando constantes em tempo de pré-passagem.
     * @param declaracoes Lista de declarações do programa.
     */
    private resolverGlobais(declaracoes: Declaracao[]): void {
        for (const decl of declaracoes) {
            if (!(decl instanceof Global)) continue;

            const nomeCompleto = decl.nome.toLowerCase();
            if (this.globais.has(nomeCompleto)) {
                this.erros.push(`A variável global '${nomeCompleto}' já foi inicializada anteriormente.`);
                continue;
            }

            const valorInicial = decl.valor ? this.avaliarConstante(decl.valor) : undefined;
            const nomeTipo = decl.tipo?.toLowerCase() ?? this.inferirTipoDeValor(valorInicial);
            const infoTipo = this.tipos.get(nomeTipo) ?? {
                nome: nomeTipo,
                plural: pluraisDoTipo(nomeTipo)[0] ?? `${nomeTipo}s`,
                comprimentoBytes: 4,
                alinhamento: 4,
                ehNumerico: nomeTipo === 'número'
            };

            const partes = nomeCompleto.split(/\s+/);
            const nomeResumido = partes[partes.length - 1] ?? nomeCompleto;

            this.globais.set(nomeCompleto, {
                nomeCompleto,
                nomeResumido,
                tipo: infoTipo,
                valorInicial,
                linha: decl.linha
            });
        }
    }

    /**
     * Avalia expressões constantes simples ("Cálculos matemáticos" da pré-passagem).
     * @param construto Expressão inicial de variável global.
     */
    private avaliarConstante(construto: Construto): any {
        if (construto instanceof Literal) {
            return construto.valor;
        }
        if (construto instanceof FracaoLiteral) {
            return construto.denominador !== 0 ? construto.numerador / construto.denominador : undefined;
        }
        if (construto instanceof QuantidadeComUnidade) {
            const quantidade = this.avaliarConstante(construto.valor);
            if (typeof quantidade !== 'number') return undefined;
            const unidade = construto.unidade.toLowerCase();
            const infoUnidade = this.tipos.get(unidade)
                ?? Array.from(this.tipos.values()).find(t => t.plural === unidade);
            const escala = infoUnidade?.razaoDeEscala ? infoUnidade.razaoDeEscala.numerador / infoUnidade.razaoDeEscala.denominador : 1;
            return quantidade * escala;
        }
        if (construto instanceof Unario) {
            const valor = this.avaliarConstante(construto.operando);
            return typeof valor === 'number' ? -valor : valor;
        }
        if (construto instanceof Binario) {
            const esq = this.avaliarConstante(construto.esquerda);
            const dir = this.avaliarConstante(construto.direita);
            if (construto.operador === 'junto com' && esq !== undefined && dir !== undefined) {
                return `${esq}${dir}`;
            }
            if (typeof esq !== 'number' || typeof dir !== 'number') return undefined;
            switch (construto.operador) {
                case 'mais': return esq + dir;
                case 'menos': return esq - dir;
                case 'vezes': return esq * dir;
                case 'dividido por': return dir !== 0 ? esq / dir : undefined;
            }
        }
        return undefined;
    }

    /**
     * Infere o tipo de uma variável global a partir do valor literal inicial.
     * @param valor Valor constante avaliado.
     */
    private inferirTipoDeValor(valor: any): string {
        if (typeof valor === 'number') return 'número';
        if (typeof valor === 'string') return 'texto';
        if (typeof valor === 'boolean') return 'bandeira';
        return 'número';
    }
}
