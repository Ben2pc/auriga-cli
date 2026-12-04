# 重构手法目录

`code-simplify` 需要回忆有哪些手法、或拆解一个大手法时读取的提醒列表。手法名沿用《重构》（Martin Fowler）中译本的译名，括号里是英文原名，具体步骤对照原书；只在名字说不清意图时加一句说明。

标 **【大】** 的手法会改变代码的形状：多出或合并一个类，或把分支结构换成多态。

## 最基础的手法

- 提炼函数 (Extract Function)、内联函数 (Inline Function)
- 提炼变量 (Extract Variable)、内联变量 (Inline Variable)
- 改变函数声明 (Change Function Declaration)、变量改名 (Rename Variable)
- 封装变量 (Encapsulate Variable)：给数据加一层访问函数，集中控制
- 引入参数对象 (Introduce Parameter Object)
- **【大】** 函数组合成类 (Combine Functions into Class)、函数组合成变换 (Combine Functions into Transform)：把操作同一份数据的函数或一组派生计算收到一处
- **【大】** 拆分阶段 (Split Phase)：把做两件事的代码拆成顺序两段

## 封装

- 封装记录 (Encapsulate Record)、封装集合 (Encapsulate Collection)：不直接暴露裸记录和集合
- 以对象取代基本类型 (Replace Primitive with Object)
- 以查询取代临时变量 (Replace Temp with Query)
- **【大】** 提炼类 (Extract Class)、内联类 (Inline Class)
- 隐藏委托关系 (Hide Delegate)、移除中间人 (Remove Middle Man)：互为反向，按中间对象有没有价值来选
- 替换算法 (Substitute Algorithm)

## 搬移特性

- 搬移函数 (Move Function)、搬移字段 (Move Field)
- 搬移语句到函数、搬移语句到调用者 (Move Statements into Function / to Callers)
- 移动语句 (Slide Statements)：把相关的语句挪到一起
- 以函数调用取代内联代码 (Replace Inline Code with Function Call)
- 拆分循环 (Split Loop)、以管道取代循环 (Replace Loop with Pipeline)
- 移除死代码 (Remove Dead Code)

## 重新组织数据

- 拆分变量 (Split Variable)、字段改名 (Rename Field)
- 以查询取代派生变量 (Replace Derived Variable with Query)：能算出来的就别存
- 改引用为值、改值为引用 (Change Reference to Value / Value to Reference)：按是否需要共享身份来选

## 简化条件逻辑

- 分解条件表达式 (Decompose Conditional)、合并条件表达式 (Consolidate Conditional Expression)
- 以守卫语句取代嵌套条件 (Replace Nested Conditional with Guard Clauses)
- **【大】** 以多态取代条件 (Replace Conditional with Polymorphism)
- **【大】** 引入特例 (Introduce Special Case)：重复的特殊值判断换成一个特例对象
- 引入断言 (Introduce Assertion)

## 重构 API

- 将查询与修改分离 (Separate Query from Modifier)
- 函数参数化 (Parameterize Function)、移除标记参数 (Remove Flag Argument)
- 保持对象完整 (Preserve Whole Object)：传整个对象，不拆成字段一个个传
- 以查询取代参数、以参数取代查询 (Replace Parameter with Query / Query with Parameter)：在参数显式和内部求值之间选
- 移除设值函数 (Remove Setting Method)
- 以工厂函数取代构造函数 (Replace Constructor with Factory Function)
- 以命令取代函数、以函数取代命令 (Replace Function with Command / Command with Function)：按是否需要把调用对象化来选

## 处理继承

- 函数上移、字段上移、构造函数本体上移 (Pull Up Method / Field / Constructor Body)
- 函数下移、字段下移 (Push Down Method / Field)
- **【大】** 以子类取代类型码 (Replace Type Code with Subclasses)
- 移除子类 (Remove Subclass)：子类没有价值时换回字段
- **【大】** 提炼超类 (Extract Superclass)
- 折叠继承体系 (Collapse Hierarchy)
- **【大】** 以委托取代子类、以委托取代超类 (Replace Subclass / Superclass with Delegate)：用组合代替继承

## 大手法是小手法的有纪律序列

标 **【大】** 的手法不是一步到位的，每一个都是一串小手法。例如提炼类：

1. 新建一个空类。
2. 搬移字段，一次一个，每次跑测试。
3. 搬移函数，一次一个，每次跑测试。
4. 收尾：检查两个类的接口，该改名的改名。

跨度越大，越要拆成可以独立理解和验证的连贯步骤，让系统持续保持可构建、可测试。
