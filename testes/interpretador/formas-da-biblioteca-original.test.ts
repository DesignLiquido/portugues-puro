import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Estrutura } from "../../fontes/declaracoes/estrutura";
import { Global } from "../../fontes/declaracoes/global";
import { pluraisDoTipo } from "../../fontes/interpretador/registro-tipos";
import tiposDeSimbolos from "../../fontes/tipos-de-simbolos";

/**
 * Formas que a biblioteca padrão e os programas do Português Puro original usam,
 * e que este interpretador aceita como o compilador original.
 */
describe('Formas da biblioteca original', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos, erros } = new Lexador().mapear(linhas);
        expect(erros).toEqual([]);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
    };

    const analisar = (linhas: string[]) => new AvaliadorSintatico().analisar(new Lexador().mapear(linhas).simbolos);

    const mensagemDeErro = () => interpretador.erros[0]?.erroInterno?.message;

    describe('Variáveis globais', () => {
        it('Aceitam uma fração como valor inicial de um tipo fração', async () => {
            await executar([
                'Uma fração é uma estrutura com um número denominado numerador e um número denominado denominador.',
                'A metade é uma fração igual a 1/2.',
                'Escreva o numerador desta metade.',
                'Escreva o denominador desta metade.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['1', '2']);
        });

        it('Aceitam um hexadecimal como valor inicial de um texto, com os bytes que ele forma', async () => {
            await executar([
                'O terminador é uma string igual a $4142.',
                'Escreva o terminador.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['AB']);
        });

        it('Aceitam um número como valor inicial de uma estrutura feita só de bytes', async () => {
            await executar([
                'Um detector é uma estrutura com 4 bytes.',
                'O detector de ignição é um detector igual a 1.',
                'Escreva o detector de ignição.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['1']);
        });

        it('Recusam um número como valor inicial de uma estrutura com campos', async () => {
            await executar([
                'Uma caixa é uma estrutura com uma largura e uma altura.',
                'A caixa principal é uma caixa igual a 1.',
            ]);
            expect(mensagemDeErro()).toMatch(/Só variáveis globais de tipos simples/);
        });
    });

    describe('Tipos', () => {
        it('Ignoram as redefinições dos tipos embutidos pela biblioteca', async () => {
            await executar([
                'Um número é uma estrutura com 4 bytes.',
                'Uma string é uma estrutura com um caractere inicial e um caractere final.',
                'Atribua 2 mais 3 para um número.',
                'Escreva o número.',
                'Atribua "abc" para uma string.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['5', 'abc']);
        });

        it('Têm "ponteiro" embutido, que começa inexistente', async () => {
            await executar([
                'Um recipiente é um ponteiro.',
                'O recipiente atual é um recipiente.',
                'Se o recipiente atual for inexistente, escreva "vazio".',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['vazio']);
        });

        it('Resolvem uma base escrita no plural: "Um quadrado são 1440 twips."', async () => {
            await executar([
                'Um twip é um número.',
                'Uma polegada são 1440 twips.',
                'Atribua 2 polegadas para um número.',
                'Escreva o número.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['2880']);
        });

        it('Derivados de um item de lista também formam listas: "uns valores literais"', async () => {
            await executar([
                'Uma variável é uma lista com um nome.',
                'Um valor literal é uma variável.',
                'Os valores literais globais são uns valores literais.',
                'Crie um valor literal.',
                'Atribua "x" para o nome deste valor literal.',
                'Acrescente o valor literal aos valores literais globais.',
                'Escreva o nome deste primeiro valor literal destes valores literais globais.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['x']);
        });

        it('Itens de listas que se referem um ao outro não se criam sem fim', async () => {
            await executar([
                'Um elemento é uma lista com uma listagem.',
                'Uma listagem é uma estrutura com uns elementos.',
                'Atribua "ok" para uma string.',
                'Crie uma listagem.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['ok']);
        });

        it('Um campo pode ficar sob outro de outro tipo com a mesma raiz', async () => {
            await executar([
                'Uma coordenada é um número.',
                'Uma caixa é uma estrutura com um número denominado x1 e uma coordenada denominada canto sob o x1.',
                'Crie uma caixa.',
                'Atribua 7 para o x1 desta caixa.',
                'Escreva o canto desta caixa.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['7']);
        });

        it('"conjunto com" vale "estrutura com", como nas bibliotecas antigas', () => {
            const [tipo, global] = analisar([
                'Uma caixa é um conjunto com uma largura e uma altura.',
                'O module é um conjunto com um número identificador e uma string nome.',
            ]);
            expect(tipo).toBeInstanceOf(Estrutura);
            expect((tipo as Estrutura).nomeBase).toBe('estrutura');
            expect((tipo as Estrutura).campos).toHaveLength(2);
            expect(global).toBeInstanceOf(Global);
            expect((global as Global).tipoProprio?.nomeBase).toBe('estrutura');
        });

        it('Campos com o nome antes do tipo primitivo: "um numerador número"', () => {
            const [tipo] = analisar(['Um racional é uma estrutura com um numerador número e um próximo nó.']);
            const campos = (tipo as Estrutura).campos;
            expect(campos[0]).toMatchObject({ nome: 'numerador', tipo: 'número' });
            // Palavras de ordem fazem parte do nome.
            expect(campos[1].nome).toBe('próximo nó');
        });
    });

    describe('Plurais', () => {
        it('Põem no plural todas as palavras de um nome composto', () => {
            expect(pluraisDoTipo('elemento da stack')).toContain('elementos das stacks');
        });

        it('Reconhecem o plural do compilador original, que põe "de" no plural', () => {
            expect(pluraisDoTipo('campo de texto')).toContain('campos des textos');
        });

        it('Seguem as regras de palavras terminadas em vogal tônica e "s", em "n" e irregulares', () => {
            expect(pluraisDoTipo('país')).toContain('países');
            expect(pluraisDoTipo('mês')).toContain('meses');
            expect(pluraisDoTipo('hífen')).toContain('hífenes');
            expect(pluraisDoTipo('caráter')).toContain('caracteres');
            expect(pluraisDoTipo('juiz')).toContain('juízes');
            expect(pluraisDoTipo('pão')).toContain('pães');
        });

        it('Variáveis globais de listas com nome composto no plural', async () => {
            await executar([
                'Um elemento da stack é uma lista com uma string.',
                'A stack é uns elementos das stacks.',
                'Se a stack estiver vazia, escreva "vazia".',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['vazia']);
        });
    });

    describe('Palavras do compilador original', () => {
        it('Literais nulos: "nula", "nulos", "nulas", "inexistentes" e "zerado"', async () => {
            await executar([
                'Uma caixa é uma estrutura com uma largura.',
                'A caixa atual é uma caixa.',
                'Crie a caixa atual.',
                'Atribua nula para a caixa atual.',
                'Se a caixa atual for inexistente, escreva "nula".',
                'Crie a caixa atual.',
                'Atribua zerado para a caixa atual.',
                'Se a caixa atual for inexistente, escreva "zerado".',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['nula', 'zerado']);
        });

        it('"chamado" designa como "denominado"', async () => {
            await executar([
                'Rotina para que se cumprimente uma string chamada pessoa:',
                '  Escreva "olá, " junto com a pessoa.',
                'Cumprimente "Ana".',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['olá, Ana']);
        });

        it('"chamada" continua sendo um nome fora da posição de designação', () => {
            const simbolos = new Lexador().mapear(['Atribua 1 para uma chamada para o destino.', 'A pilha de chamadas é um número.']).simbolos;
            const chamadas = simbolos.filter(s => /^chamad/i.test(s.lexema));
            expect(chamadas.map(s => s.tipo)).toEqual([tiposDeSimbolos.IDENTIFICADOR, tiposDeSimbolos.IDENTIFICADOR]);
        });

        it('Equivalências de preposições no casamento de cabeçalhos: desde, contendo, dado, em e sob', async () => {
            await executar([
                'Rotina para que se mostre algo usando uma string:',
                '  Escreva a string.',
                'Rotina para que se guarde uma string para uma segunda string:',
                '  Escreva "guardado: " junto com a string.',
                'Rotina para que se pinte uma string sobre uma segunda string:',
                '  Escreva "sobre: " junto com a string.',
                'Mostre algo desde "a".',
                'Mostre algo contendo "b".',
                'Mostre algo dado "c".',
                'Guarde "d" em "e".',
                'Pinte "f" sob "g".',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['a', 'b', 'c', 'guardado: d', 'sobre: f']);
        });
    });

    describe('Rotinas de código de máquina', () => {
        it('O comando nativo tem preferência sobre uma rotina feita só de "Decodifique"', async () => {
            await executar([
                'Uma word é um número.',
                'Rotina para que se atribua um número para uma word:',
                '  Decodifique $8B4508.',
                'Atribua 5 para uma word.',
                'Escreva a word.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['5']);
        });
    });
});
