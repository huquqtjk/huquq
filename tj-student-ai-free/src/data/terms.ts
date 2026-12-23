// Луғати термини таълимӣ: тоҷикӣ | русӣ | англисӣ
export const TERMS: [string, string, string][] = `таҳқиқот|исследование|research
усул|метод|method
методология|методология|methodology
натиҷа|результат|result
хулоса|вывод|conclusion
муқаддима|введение|introduction
мундариҷа|содержание|table of contents
рӯйхати адабиёт|список литературы|list of references
иқтибос|цитата|quotation
манбаъ|источник|source
мақсад|цель|aim
вазифа|задача|objective
фарзия|гипотеза|hypothesis
назария|теория|theory
амалия|практика|practice
таҳлил|анализ|analysis
синтез|синтез|synthesis
муқоиса|сравнение|comparison
мафҳум|понятие|concept
таъриф|определение|definition
истилоҳ|термин|term
объекти таҳқиқот|объект исследования|object of research
предмети таҳқиқот|предмет исследования|subject of research
навгонии илмӣ|научная новизна|scientific novelty
аҳаммияти амалӣ|практическая значимость|practical significance
таҷриба|эксперимент|experiment
мушоҳида|наблюдение|observation
андозагирӣ|измерение|measurement
хатогӣ|погрешность|error
пурсиш|опрос|survey
омор|статистика|statistics
маълумот|данные|data
ҷадвал|таблица|table
расм|рисунок|figure
замима|приложение|appendix
боб|глава|chapter
зербоб|параграф|section
реферат|реферат|essay paper
кори курсӣ|курсовая работа|term paper
рисолаи хатм|дипломная работа|graduation thesis
мақолаи илмӣ|научная статья|scientific article
фишурда|аннотация|abstract
калидвожаҳо|ключевые слова|keywords
тақриз|рецензия|review
донишгоҳ|университет|university
донишкада|институт|institute
коллеҷ|колледж|college
факултет|факультет|faculty
кафедра|кафедра|department
донишҷӯ|студент|student
омӯзгор|преподаватель|teacher
дотсент|доцент|associate professor
маърӯза|лекция|lecture
дарси амалӣ|практическое занятие|practical class
кори лабораторӣ|лабораторная работа|laboratory work
имтиҳон|экзамен|exam
санҷиш|зачёт|credit test
баҳо|оценка|grade
низоми кредитӣ|кредитная система|credit system
барномаи таълимӣ|учебная программа|curriculum
таълим|обучение|teaching
тарбия|воспитание|upbringing
салоҳият|компетенция|competence
малака|навык|skill
дониш|знание|knowledge
қонун|закон|law
кодекс|кодекс|code
моддаи қонун|статья закона|article of law
ҳуқуқ|право|right
уҳдадорӣ|обязанность|duty
ҷавобгарӣ|ответственность|liability
шартнома|договор|contract
субъект|субъект|subject
давлат|государство|state
ҷомеа|общество|society
иқтисодиёт|экономика|economy
бозор|рынок|market
талабот|спрос|demand
арза|предложение|supply
даромад|доход|income
хароҷот|расходы|expenses
фоида|прибыль|profit
андоз|налог|tax
буҷет|бюджет|budget
сармоягузорӣ|инвестиция|investment
рақобат|конкуренция|competition
идоракунӣ|управление|management
банақшагирӣ|планирование|planning
рушди устувор|устойчивое развитие|sustainable development
муҳити зист|окружающая среда|environment
саломатӣ|здоровье|health
беморӣ|болезнь|disease
ташхис|диагноз|diagnosis
табобат|лечение|treatment
пешгирӣ|профилактика|prevention
ҳуҷайра|клетка|cell
хун|кровь|blood
энергия|энергия|energy
қувва|сила|force
суръат|скорость|velocity
шитоб|ускорение|acceleration
ҷараён|ток|current
шиддат|напряжение|voltage
муқовимат|сопротивление|resistance
модда|вещество|substance
реаксия|реакция|reaction
муодила|уравнение|equation
функсия|функция|function
ҳосила|производная|derivative
эҳтимолият|вероятность|probability
миёнаи арифметикӣ|среднее арифметическое|arithmetic mean
алгоритм|алгоритм|algorithm
барномасозӣ|программирование|programming
шабакаи компютерӣ|компьютерная сеть|computer network
амнияти иттилоотӣ|информационная безопасность|information security
зеҳни сунъӣ|искусственный интеллект|artificial intelligence
технологияи иттилоотӣ|информационная технология|information technology
забон|язык|language
адабиёт|литература|literature
таърих|история|history
фарҳанг|культура|culture
мерос|наследие|heritage
тарҷума|перевод|translation`.split('\n').map(l => l.split('|') as [string, string, string]);
