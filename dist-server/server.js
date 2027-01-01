// @bun
var __defProp = Object.defineProperty;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// server/src/schema.ts
var exports_schema = {};
__export(exports_schema, {
  AUDIO_MODES: () => AUDIO_MODES,
  CAPTION_TEMPLATES: () => CAPTION_TEMPLATES,
  LAYOUTS: () => LAYOUTS,
  clips: () => clips,
  dubCache: () => dubCache,
  jobs: () => jobs,
  sourceCache: () => sourceCache,
  templates: () => templates,
  trendingState: () => trendingState,
  trendingStreams: () => trendingStreams
});

// server-main.ts
import { Database as Database2 } from "bun:sqlite";

// node_modules/drizzle-orm/bun-sqlite/driver.js
import { Database } from "bun:sqlite";

// node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// node_modules/drizzle-orm/logger.js
class ConsoleLogWriter {
  static [entityKind] = "ConsoleLogWriter";
  write(message) {
    console.log(message);
  }
}

class DefaultLogger {
  static [entityKind] = "DefaultLogger";
  writer;
  constructor(config) {
    this.writer = config?.writer ?? new ConsoleLogWriter;
  }
  logQuery(query, params) {
    const stringifiedParams = params.map((p) => {
      try {
        return JSON.stringify(p);
      } catch {
        return String(p);
      }
    });
    const paramsStr = stringifiedParams.length ? ` -- params: [${stringifiedParams.join(", ")}]` : "";
    this.writer.write(`Query: ${query}${paramsStr}`);
  }
}

class NoopLogger {
  static [entityKind] = "NoopLogger";
  logQuery() {}
}

// node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}
function getTableName(table) {
  return table[TableName];
}
function getTableUniqueName(table) {
  return `${table[Schema] ?? "public"}.${table[TableName]}`;
}

// node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

class WithSubquery extends Subquery {
  static [entityKind] = "WithSubquery";
}

// node_modules/drizzle-orm/version.js
var version = "0.45.2";

// node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
function fillPlaceholders(params, values) {
  return params.map((p) => {
    if (is(p, Placeholder)) {
      if (!(p.name in values)) {
        throw new Error(`No value for placeholder "${p.name}" was provided`);
      }
      return values[p.name];
    }
    if (is(p, Param) && is(p.value, Placeholder)) {
      if (!(p.value.name in values)) {
        throw new Error(`No value for placeholder "${p.value.name}" was provided`);
      }
      return p.encoder.mapToDriverValue(values[p.value.name]);
    }
    return p;
  });
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// node_modules/drizzle-orm/utils.js
function mapResultRow(columns, row, joinsNotNullableMap) {
  const nullifyMap = {};
  const result = columns.reduce((result2, { path, field }, columnIndex) => {
    let decoder;
    if (is(field, Column)) {
      decoder = field;
    } else if (is(field, SQL)) {
      decoder = field.decoder;
    } else if (is(field, Subquery)) {
      decoder = field._.sql.decoder;
    } else {
      decoder = field.sql.decoder;
    }
    let node = result2;
    for (const [pathChunkIndex, pathChunk] of path.entries()) {
      if (pathChunkIndex < path.length - 1) {
        if (!(pathChunk in node)) {
          node[pathChunk] = {};
        }
        node = node[pathChunk];
      } else {
        const rawValue = row[columnIndex];
        const value = node[pathChunk] = rawValue === null ? null : decoder.mapFromDriverValue(rawValue);
        if (joinsNotNullableMap && is(field, Column) && path.length === 2) {
          const objectName = path[0];
          if (!(objectName in nullifyMap)) {
            nullifyMap[objectName] = value === null ? getTableName(field.table) : false;
          } else if (typeof nullifyMap[objectName] === "string" && nullifyMap[objectName] !== getTableName(field.table)) {
            nullifyMap[objectName] = false;
          }
        }
      }
    }
    return result2;
  }, {});
  if (joinsNotNullableMap && Object.keys(nullifyMap).length > 0) {
    for (const [objectName, tableName] of Object.entries(nullifyMap)) {
      if (typeof tableName === "string" && !joinsNotNullableMap[tableName]) {
        result[objectName] = null;
      }
    }
  }
  return result;
}
function orderSelectedFields(fields, pathPrefix) {
  return Object.entries(fields).reduce((result, [name, field]) => {
    if (typeof name !== "string") {
      return result;
    }
    const newPath = pathPrefix ? [...pathPrefix, name] : [name];
    if (is(field, Column) || is(field, SQL) || is(field, SQL.Aliased) || is(field, Subquery)) {
      result.push({ path: newPath, field });
    } else if (is(field, Table)) {
      result.push(...orderSelectedFields(field[Table.Symbol.Columns], newPath));
    } else {
      result.push(...orderSelectedFields(field, newPath));
    }
    return result;
  }, []);
}
function haveSameKeys(left, right) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  for (const [index, key] of leftKeys.entries()) {
    if (key !== rightKeys[index]) {
      return false;
    }
  }
  return true;
}
function mapUpdateSet(table, values) {
  const entries = Object.entries(values).filter(([, value]) => value !== undefined).map(([key, value]) => {
    if (is(value, SQL) || is(value, Column)) {
      return [key, value];
    } else {
      return [key, new Param(value, table[Table.Symbol.Columns][key])];
    }
  });
  if (entries.length === 0) {
    throw new Error("No values to set");
  }
  return Object.fromEntries(entries);
}
function applyMixins(baseClass, extendedClasses) {
  for (const extendedClass of extendedClasses) {
    for (const name of Object.getOwnPropertyNames(extendedClass.prototype)) {
      if (name === "constructor")
        continue;
      Object.defineProperty(baseClass.prototype, name, Object.getOwnPropertyDescriptor(extendedClass.prototype, name) || /* @__PURE__ */ Object.create(null));
    }
  }
}
function getTableColumns(table) {
  return table[Table.Symbol.Columns];
}
function getTableLikeName(table) {
  return is(table, Subquery) ? table._.alias : is(table, View) ? table[ViewBaseConfig].name : is(table, SQL) ? undefined : table[Table.Symbol.IsAlias] ? table[Table.Symbol.Name] : table[Table.Symbol.BaseName];
}
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
function isConfig(data) {
  if (typeof data !== "object" || data === null)
    return false;
  if (data.constructor.name !== "Object")
    return false;
  if ("logger" in data) {
    const type = typeof data["logger"];
    if (type !== "boolean" && (type !== "object" || typeof data["logger"]["logQuery"] !== "function") && type !== "undefined")
      return false;
    return true;
  }
  if ("schema" in data) {
    const type = typeof data["schema"];
    if (type !== "object" && type !== "undefined")
      return false;
    return true;
  }
  if ("casing" in data) {
    const type = typeof data["casing"];
    if (type !== "string" && type !== "undefined")
      return false;
    return true;
  }
  if ("mode" in data) {
    if (data["mode"] !== "default" || data["mode"] !== "planetscale" || data["mode"] !== undefined)
      return false;
    return true;
  }
  if ("connection" in data) {
    const type = typeof data["connection"];
    if (type !== "string" && type !== "object" && type !== "undefined")
      return false;
    return true;
  }
  if ("client" in data) {
    const type = typeof data["client"];
    if (type !== "object" && type !== "function" && type !== "undefined")
      return false;
    return true;
  }
  if (Object.keys(data).length === 0)
    return true;
  return false;
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// node_modules/drizzle-orm/pg-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:PgInlineForeignKeys");
var EnableRLS = Symbol.for("drizzle:EnableRLS");

class PgTable extends Table {
  static [entityKind] = "PgTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys,
    EnableRLS
  });
  [InlineForeignKeys] = [];
  [EnableRLS] = false;
  [Table.Symbol.ExtraConfigBuilder] = undefined;
  [Table.Symbol.ExtraConfigColumns] = {};
}

// node_modules/drizzle-orm/pg-core/primary-keys.js
class PrimaryKeyBuilder {
  static [entityKind] = "PgPrimaryKeyBuilder";
  columns;
  name;
  constructor(columns, name) {
    this.columns = columns;
    this.name = name;
  }
  build(table) {
    return new PrimaryKey(table, this.columns, this.name);
  }
}

class PrimaryKey {
  constructor(table, columns, name) {
    this.table = table;
    this.columns = columns;
    this.name = name;
  }
  static [entityKind] = "PgPrimaryKey";
  columns;
  name;
  getName() {
    return this.name ?? `${this.table[PgTable.Symbol.Name]}_${this.columns.map((column) => column.name).join("_")}_pk`;
  }
}

// node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
var ne = (left, right) => {
  return sql`${left} <> ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
function or(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" or ")),
    new StringChunk(")")
  ]);
}
function not(condition) {
  return sql`not ${condition}`;
}
var gt = (left, right) => {
  return sql`${left} > ${bindIfParam(right, left)}`;
};
var gte = (left, right) => {
  return sql`${left} >= ${bindIfParam(right, left)}`;
};
var lt = (left, right) => {
  return sql`${left} < ${bindIfParam(right, left)}`;
};
var lte = (left, right) => {
  return sql`${left} <= ${bindIfParam(right, left)}`;
};
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}
function notInArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`true`;
    }
    return sql`${column} not in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} not in ${bindIfParam(values, column)}`;
}
function isNull(value) {
  return sql`${value} is null`;
}
function isNotNull(value) {
  return sql`${value} is not null`;
}
function exists(subquery) {
  return sql`exists ${subquery}`;
}
function notExists(subquery) {
  return sql`not exists ${subquery}`;
}
function between(column, min, max) {
  return sql`${column} between ${bindIfParam(min, column)} and ${bindIfParam(max, column)}`;
}
function notBetween(column, min, max) {
  return sql`${column} not between ${bindIfParam(min, column)} and ${bindIfParam(max, column)}`;
}
function like(column, value) {
  return sql`${column} like ${value}`;
}
function notLike(column, value) {
  return sql`${column} not like ${value}`;
}
function ilike(column, value) {
  return sql`${column} ilike ${value}`;
}
function notIlike(column, value) {
  return sql`${column} not ilike ${value}`;
}

// node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
function desc(column) {
  return sql`${column} desc`;
}

// node_modules/drizzle-orm/relations.js
class Relation {
  constructor(sourceTable, referencedTable, relationName) {
    this.sourceTable = sourceTable;
    this.referencedTable = referencedTable;
    this.relationName = relationName;
    this.referencedTableName = referencedTable[Table.Symbol.Name];
  }
  static [entityKind] = "Relation";
  referencedTableName;
  fieldName;
}

class Relations {
  constructor(table, config) {
    this.table = table;
    this.config = config;
  }
  static [entityKind] = "Relations";
}

class One extends Relation {
  constructor(sourceTable, referencedTable, config, isNullable) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
    this.isNullable = isNullable;
  }
  static [entityKind] = "One";
  withFieldName(fieldName) {
    const relation = new One(this.sourceTable, this.referencedTable, this.config, this.isNullable);
    relation.fieldName = fieldName;
    return relation;
  }
}

class Many extends Relation {
  constructor(sourceTable, referencedTable, config) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
  }
  static [entityKind] = "Many";
  withFieldName(fieldName) {
    const relation = new Many(this.sourceTable, this.referencedTable, this.config);
    relation.fieldName = fieldName;
    return relation;
  }
}
function getOperators() {
  return {
    and,
    between,
    eq,
    exists,
    gt,
    gte,
    ilike,
    inArray,
    isNull,
    isNotNull,
    like,
    lt,
    lte,
    ne,
    not,
    notBetween,
    notExists,
    notLike,
    notIlike,
    notInArray,
    or,
    sql
  };
}
function getOrderByOperators() {
  return {
    sql,
    asc,
    desc
  };
}
function extractTablesRelationalConfig(schema, configHelpers) {
  if (Object.keys(schema).length === 1 && "default" in schema && !is(schema["default"], Table)) {
    schema = schema["default"];
  }
  const tableNamesMap = {};
  const relationsBuffer = {};
  const tablesConfig = {};
  for (const [key, value] of Object.entries(schema)) {
    if (is(value, Table)) {
      const dbName = getTableUniqueName(value);
      const bufferedRelations = relationsBuffer[dbName];
      tableNamesMap[dbName] = key;
      tablesConfig[key] = {
        tsName: key,
        dbName: value[Table.Symbol.Name],
        schema: value[Table.Symbol.Schema],
        columns: value[Table.Symbol.Columns],
        relations: bufferedRelations?.relations ?? {},
        primaryKey: bufferedRelations?.primaryKey ?? []
      };
      for (const column of Object.values(value[Table.Symbol.Columns])) {
        if (column.primary) {
          tablesConfig[key].primaryKey.push(column);
        }
      }
      const extraConfig = value[Table.Symbol.ExtraConfigBuilder]?.(value[Table.Symbol.ExtraConfigColumns]);
      if (extraConfig) {
        for (const configEntry of Object.values(extraConfig)) {
          if (is(configEntry, PrimaryKeyBuilder)) {
            tablesConfig[key].primaryKey.push(...configEntry.columns);
          }
        }
      }
    } else if (is(value, Relations)) {
      const dbName = getTableUniqueName(value.table);
      const tableName = tableNamesMap[dbName];
      const relations2 = value.config(configHelpers(value.table));
      let primaryKey;
      for (const [relationName, relation] of Object.entries(relations2)) {
        if (tableName) {
          const tableConfig = tablesConfig[tableName];
          tableConfig.relations[relationName] = relation;
          if (primaryKey) {
            tableConfig.primaryKey.push(...primaryKey);
          }
        } else {
          if (!(dbName in relationsBuffer)) {
            relationsBuffer[dbName] = {
              relations: {},
              primaryKey
            };
          }
          relationsBuffer[dbName].relations[relationName] = relation;
        }
      }
    }
  }
  return { tables: tablesConfig, tableNamesMap };
}
function createOne(sourceTable) {
  return function one(table, config) {
    return new One(sourceTable, table, config, config?.fields.reduce((res, f) => res && f.notNull, true) ?? false);
  };
}
function createMany(sourceTable) {
  return function many(referencedTable, config) {
    return new Many(sourceTable, referencedTable, config);
  };
}
function normalizeRelation(schema, tableNamesMap, relation) {
  if (is(relation, One) && relation.config) {
    return {
      fields: relation.config.fields,
      references: relation.config.references
    };
  }
  const referencedTableTsName = tableNamesMap[getTableUniqueName(relation.referencedTable)];
  if (!referencedTableTsName) {
    throw new Error(`Table "${relation.referencedTable[Table.Symbol.Name]}" not found in schema`);
  }
  const referencedTableConfig = schema[referencedTableTsName];
  if (!referencedTableConfig) {
    throw new Error(`Table "${referencedTableTsName}" not found in schema`);
  }
  const sourceTable = relation.sourceTable;
  const sourceTableTsName = tableNamesMap[getTableUniqueName(sourceTable)];
  if (!sourceTableTsName) {
    throw new Error(`Table "${sourceTable[Table.Symbol.Name]}" not found in schema`);
  }
  const reverseRelations = [];
  for (const referencedTableRelation of Object.values(referencedTableConfig.relations)) {
    if (relation.relationName && relation !== referencedTableRelation && referencedTableRelation.relationName === relation.relationName || !relation.relationName && referencedTableRelation.referencedTable === relation.sourceTable) {
      reverseRelations.push(referencedTableRelation);
    }
  }
  if (reverseRelations.length > 1) {
    throw relation.relationName ? new Error(`There are multiple relations with name "${relation.relationName}" in table "${referencedTableTsName}"`) : new Error(`There are multiple relations between "${referencedTableTsName}" and "${relation.sourceTable[Table.Symbol.Name]}". Please specify relation name`);
  }
  if (reverseRelations[0] && is(reverseRelations[0], One) && reverseRelations[0].config) {
    return {
      fields: reverseRelations[0].config.references,
      references: reverseRelations[0].config.fields
    };
  }
  throw new Error(`There is not enough information to infer relation "${sourceTableTsName}.${relation.fieldName}"`);
}
function createTableRelationsHelpers(sourceTable) {
  return {
    one: createOne(sourceTable),
    many: createMany(sourceTable)
  };
}
function mapRelationalRow(tablesConfig, tableConfig, row, buildQueryResultSelection, mapColumnValue = (value) => value) {
  const result = {};
  for (const [
    selectionItemIndex,
    selectionItem
  ] of buildQueryResultSelection.entries()) {
    if (selectionItem.isJson) {
      const relation = tableConfig.relations[selectionItem.tsKey];
      const rawSubRows = row[selectionItemIndex];
      const subRows = typeof rawSubRows === "string" ? JSON.parse(rawSubRows) : rawSubRows;
      result[selectionItem.tsKey] = is(relation, One) ? subRows && mapRelationalRow(tablesConfig, tablesConfig[selectionItem.relationTableTsKey], subRows, selectionItem.selection, mapColumnValue) : subRows.map((subRow) => mapRelationalRow(tablesConfig, tablesConfig[selectionItem.relationTableTsKey], subRow, selectionItem.selection, mapColumnValue));
    } else {
      const value = mapColumnValue(row[selectionItemIndex]);
      const field = selectionItem.field;
      let decoder;
      if (is(field, Column)) {
        decoder = field;
      } else if (is(field, SQL)) {
        decoder = field.decoder;
      } else {
        decoder = field.sql.decoder;
      }
      result[selectionItem.tsKey] = value === null ? null : decoder.mapFromDriverValue(value);
    }
  }
  return result;
}

// node_modules/drizzle-orm/alias.js
class ColumnAliasProxyHandler {
  constructor(table) {
    this.table = table;
  }
  static [entityKind] = "ColumnAliasProxyHandler";
  get(columnObj, prop) {
    if (prop === "table") {
      return this.table;
    }
    return columnObj[prop];
  }
}

class TableAliasProxyHandler {
  constructor(alias, replaceOriginalName) {
    this.alias = alias;
    this.replaceOriginalName = replaceOriginalName;
  }
  static [entityKind] = "TableAliasProxyHandler";
  get(target, prop) {
    if (prop === Table.Symbol.IsAlias) {
      return true;
    }
    if (prop === Table.Symbol.Name) {
      return this.alias;
    }
    if (this.replaceOriginalName && prop === Table.Symbol.OriginalName) {
      return this.alias;
    }
    if (prop === ViewBaseConfig) {
      return {
        ...target[ViewBaseConfig],
        name: this.alias,
        isAlias: true
      };
    }
    if (prop === Table.Symbol.Columns) {
      const columns = target[Table.Symbol.Columns];
      if (!columns) {
        return columns;
      }
      const proxiedColumns = {};
      Object.keys(columns).map((key) => {
        proxiedColumns[key] = new Proxy(columns[key], new ColumnAliasProxyHandler(new Proxy(target, this)));
      });
      return proxiedColumns;
    }
    const value = target[prop];
    if (is(value, Column)) {
      return new Proxy(value, new ColumnAliasProxyHandler(new Proxy(target, this)));
    }
    return value;
  }
}
function aliasedTable(table, tableAlias) {
  return new Proxy(table, new TableAliasProxyHandler(tableAlias, false));
}
function aliasedTableColumn(column, tableAlias) {
  return new Proxy(column, new ColumnAliasProxyHandler(new Proxy(column.table, new TableAliasProxyHandler(tableAlias, false))));
}
function mapColumnsInAliasedSQLToAlias(query, alias) {
  return new SQL.Aliased(mapColumnsInSQLToAlias(query.sql, alias), query.fieldAlias);
}
function mapColumnsInSQLToAlias(query, alias) {
  return sql.join(query.queryChunks.map((c) => {
    if (is(c, Column)) {
      return aliasedTableColumn(c, alias);
    }
    if (is(c, SQL)) {
      return mapColumnsInSQLToAlias(c, alias);
    }
    if (is(c, SQL.Aliased)) {
      return mapColumnsInAliasedSQLToAlias(c, alias);
    }
    return c;
  }));
}

// node_modules/drizzle-orm/selection-proxy.js
class SelectionProxyHandler {
  static [entityKind] = "SelectionProxyHandler";
  config;
  constructor(config) {
    this.config = { ...config };
  }
  get(subquery, prop) {
    if (prop === "_") {
      return {
        ...subquery["_"],
        selectedFields: new Proxy(subquery._.selectedFields, this)
      };
    }
    if (prop === ViewBaseConfig) {
      return {
        ...subquery[ViewBaseConfig],
        selectedFields: new Proxy(subquery[ViewBaseConfig].selectedFields, this)
      };
    }
    if (typeof prop === "symbol") {
      return subquery[prop];
    }
    const columns = is(subquery, Subquery) ? subquery._.selectedFields : is(subquery, View) ? subquery[ViewBaseConfig].selectedFields : subquery;
    const value = columns[prop];
    if (is(value, SQL.Aliased)) {
      if (this.config.sqlAliasedBehavior === "sql" && !value.isSelectionField) {
        return value.sql;
      }
      const newValue = value.clone();
      newValue.isSelectionField = true;
      return newValue;
    }
    if (is(value, SQL)) {
      if (this.config.sqlBehavior === "sql") {
        return value;
      }
      throw new Error(`You tried to reference "${prop}" field from a subquery, which is a raw SQL field, but it doesn't have an alias declared. Please add an alias to the field using ".as('alias')" method.`);
    }
    if (is(value, Column)) {
      if (this.config.alias) {
        return new Proxy(value, new ColumnAliasProxyHandler(new Proxy(value.table, new TableAliasProxyHandler(this.config.alias, this.config.replaceOriginalName ?? false))));
      }
      return value;
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }
    return new Proxy(value, new SelectionProxyHandler(this.config));
  }
}

// node_modules/drizzle-orm/query-promise.js
class QueryPromise {
  static [entityKind] = "QueryPromise";
  [Symbol.toStringTag] = "QueryPromise";
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
  finally(onFinally) {
    return this.then((value) => {
      onFinally?.();
      return value;
    }, (reason) => {
      onFinally?.();
      throw reason;
    });
  }
  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }
}

// node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer,
    numeric,
    real,
    text
  };
}

// node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys2 = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys: InlineForeignKeys2
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys2] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys2].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// node_modules/drizzle-orm/sqlite-core/utils.js
function extractUsedTable(table) {
  if (is(table, SQLiteTable)) {
    return [`${table[Table.Symbol.BaseName]}`];
  }
  if (is(table, Subquery)) {
    return table._.usedTables ?? [];
  }
  if (is(table, SQL)) {
    return table.usedTables ?? [];
  }
  return [];
}

// node_modules/drizzle-orm/sqlite-core/query-builders/delete.js
class SQLiteDeleteBase extends QueryPromise {
  constructor(table, session, dialect, withList) {
    super();
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.config = { table, withList };
  }
  static [entityKind] = "SQLiteDelete";
  config;
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  getSQL() {
    return this.dialect.buildDeleteQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "delete",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute(placeholderValues) {
    return this._prepare().execute(placeholderValues);
  }
  $dynamic() {
    return this;
  }
}

// node_modules/drizzle-orm/casing.js
function toSnakeCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.map((word) => word.toLowerCase()).join("_");
}
function toCamelCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.reduce((acc, word, i) => {
    const formattedWord = i === 0 ? word.toLowerCase() : `${word[0].toUpperCase()}${word.slice(1)}`;
    return acc + formattedWord;
  }, "");
}
function noopCase(input) {
  return input;
}

class CasingCache {
  static [entityKind] = "CasingCache";
  cache = {};
  cachedTables = {};
  convert;
  constructor(casing) {
    this.convert = casing === "snake_case" ? toSnakeCase : casing === "camelCase" ? toCamelCase : noopCase;
  }
  getColumnCasing(column) {
    if (!column.keyAsName)
      return column.name;
    const schema = column.table[Table.Symbol.Schema] ?? "public";
    const tableName = column.table[Table.Symbol.OriginalName];
    const key = `${schema}.${tableName}.${column.name}`;
    if (!this.cache[key]) {
      this.cacheTable(column.table);
    }
    return this.cache[key];
  }
  cacheTable(table) {
    const schema = table[Table.Symbol.Schema] ?? "public";
    const tableName = table[Table.Symbol.OriginalName];
    const tableKey = `${schema}.${tableName}`;
    if (!this.cachedTables[tableKey]) {
      for (const column of Object.values(table[Table.Symbol.Columns])) {
        const columnKey = `${tableKey}.${column.name}`;
        this.cache[columnKey] = this.convert(column.name);
      }
      this.cachedTables[tableKey] = true;
    }
  }
  clearCache() {
    this.cache = {};
    this.cachedTables = {};
  }
}

// node_modules/drizzle-orm/errors.js
class DrizzleError extends Error {
  static [entityKind] = "DrizzleError";
  constructor({ message, cause }) {
    super(message);
    this.name = "DrizzleError";
    this.cause = cause;
  }
}

class DrizzleQueryError extends Error {
  constructor(query, params, cause) {
    super(`Failed query: ${query}
params: ${params}`);
    this.query = query;
    this.params = params;
    this.cause = cause;
    Error.captureStackTrace(this, DrizzleQueryError);
    if (cause)
      this.cause = cause;
  }
}

class TransactionRollbackError extends DrizzleError {
  static [entityKind] = "TransactionRollbackError";
  constructor() {
    super({ message: "Rollback" });
  }
}

// node_modules/drizzle-orm/sqlite-core/view-base.js
class SQLiteViewBase extends View {
  static [entityKind] = "SQLiteViewBase";
}

// node_modules/drizzle-orm/sqlite-core/dialect.js
class SQLiteDialect {
  static [entityKind] = "SQLiteDialect";
  casing;
  constructor(config) {
    this.casing = new CasingCache(config?.casing);
  }
  escapeName(name) {
    return `"${name.replace(/"/g, '""')}"`;
  }
  escapeParam(_num) {
    return "?";
  }
  escapeString(str) {
    return `'${str.replace(/'/g, "''")}'`;
  }
  buildWithCTE(queries) {
    if (!queries?.length)
      return;
    const withSqlChunks = [sql`with `];
    for (const [i, w] of queries.entries()) {
      withSqlChunks.push(sql`${sql.identifier(w._.alias)} as (${w._.sql})`);
      if (i < queries.length - 1) {
        withSqlChunks.push(sql`, `);
      }
    }
    withSqlChunks.push(sql` `);
    return sql.join(withSqlChunks);
  }
  buildDeleteQuery({
    table,
    where,
    returning,
    withList,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const whereSql = where ? sql` where ${where}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}delete from ${table}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  buildUpdateSet(table, set) {
    const tableColumns = table[Table.Symbol.Columns];
    const columnNames = Object.keys(tableColumns).filter((colName) => set[colName] !== undefined || tableColumns[colName]?.onUpdateFn !== undefined);
    const setSize = columnNames.length;
    return sql.join(columnNames.flatMap((colName, i) => {
      const col = tableColumns[colName];
      const onUpdateFnResult = col.onUpdateFn?.();
      const value = set[colName] ?? (is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col));
      const res = sql`${sql.identifier(this.casing.getColumnCasing(col))} = ${value}`;
      if (i < setSize - 1) {
        return [res, sql.raw(", ")];
      }
      return [res];
    }));
  }
  buildUpdateQuery({
    table,
    set,
    where,
    returning,
    withList,
    joins,
    from,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const setSql = this.buildUpdateSet(table, set);
    const fromSql = from && sql.join([sql.raw(" from "), this.buildFromTable(from)]);
    const joinsSql = this.buildJoins(joins);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const whereSql = where ? sql` where ${where}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}update ${table} set ${setSql}${fromSql}${joinsSql}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  buildSelection(fields, { isSingleTable = false } = {}) {
    const columnsLen = fields.length;
    const chunks = fields.flatMap(({ field }, i) => {
      const chunk = [];
      if (is(field, SQL.Aliased) && field.isSelectionField) {
        chunk.push(sql.identifier(field.fieldAlias));
      } else if (is(field, SQL.Aliased) || is(field, SQL)) {
        const query = is(field, SQL.Aliased) ? field.sql : field;
        if (isSingleTable) {
          chunk.push(new SQL(query.queryChunks.map((c) => {
            if (is(c, Column)) {
              return sql.identifier(this.casing.getColumnCasing(c));
            }
            return c;
          })));
        } else {
          chunk.push(query);
        }
        if (is(field, SQL.Aliased)) {
          chunk.push(sql` as ${sql.identifier(field.fieldAlias)}`);
        }
      } else if (is(field, Column)) {
        const tableName = field.table[Table.Symbol.Name];
        if (field.columnType === "SQLiteNumericBigInt") {
          if (isSingleTable) {
            chunk.push(sql`cast(${sql.identifier(this.casing.getColumnCasing(field))} as text)`);
          } else {
            chunk.push(sql`cast(${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))} as text)`);
          }
        } else {
          if (isSingleTable) {
            chunk.push(sql.identifier(this.casing.getColumnCasing(field)));
          } else {
            chunk.push(sql`${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))}`);
          }
        }
      } else if (is(field, Subquery)) {
        const entries = Object.entries(field._.selectedFields);
        if (entries.length === 1) {
          const entry = entries[0][1];
          const fieldDecoder = is(entry, SQL) ? entry.decoder : is(entry, Column) ? { mapFromDriverValue: (v) => entry.mapFromDriverValue(v) } : entry.sql.decoder;
          if (fieldDecoder)
            field._.sql.decoder = fieldDecoder;
        }
        chunk.push(field);
      }
      if (i < columnsLen - 1) {
        chunk.push(sql`, `);
      }
      return chunk;
    });
    return sql.join(chunks);
  }
  buildJoins(joins) {
    if (!joins || joins.length === 0) {
      return;
    }
    const joinsArray = [];
    if (joins) {
      for (const [index, joinMeta] of joins.entries()) {
        if (index === 0) {
          joinsArray.push(sql` `);
        }
        const table = joinMeta.table;
        const onSql = joinMeta.on ? sql` on ${joinMeta.on}` : undefined;
        if (is(table, SQLiteTable)) {
          const tableName = table[SQLiteTable.Symbol.Name];
          const tableSchema = table[SQLiteTable.Symbol.Schema];
          const origTableName = table[SQLiteTable.Symbol.OriginalName];
          const alias = tableName === origTableName ? undefined : joinMeta.alias;
          joinsArray.push(sql`${sql.raw(joinMeta.joinType)} join ${tableSchema ? sql`${sql.identifier(tableSchema)}.` : undefined}${sql.identifier(origTableName)}${alias && sql` ${sql.identifier(alias)}`}${onSql}`);
        } else {
          joinsArray.push(sql`${sql.raw(joinMeta.joinType)} join ${table}${onSql}`);
        }
        if (index < joins.length - 1) {
          joinsArray.push(sql` `);
        }
      }
    }
    return sql.join(joinsArray);
  }
  buildLimit(limit) {
    return typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : undefined;
  }
  buildOrderBy(orderBy) {
    const orderByList = [];
    if (orderBy) {
      for (const [index, orderByValue] of orderBy.entries()) {
        orderByList.push(orderByValue);
        if (index < orderBy.length - 1) {
          orderByList.push(sql`, `);
        }
      }
    }
    return orderByList.length > 0 ? sql` order by ${sql.join(orderByList)}` : undefined;
  }
  buildFromTable(table) {
    if (is(table, Table) && table[Table.Symbol.IsAlias]) {
      return sql`${sql`${sql.identifier(table[Table.Symbol.Schema] ?? "")}.`.if(table[Table.Symbol.Schema])}${sql.identifier(table[Table.Symbol.OriginalName])} ${sql.identifier(table[Table.Symbol.Name])}`;
    }
    return table;
  }
  buildSelectQuery({
    withList,
    fields,
    fieldsFlat,
    where,
    having,
    table,
    joins,
    orderBy,
    groupBy,
    limit,
    offset,
    distinct,
    setOperators
  }) {
    const fieldsList = fieldsFlat ?? orderSelectedFields(fields);
    for (const f of fieldsList) {
      if (is(f.field, Column) && getTableName(f.field.table) !== (is(table, Subquery) ? table._.alias : is(table, SQLiteViewBase) ? table[ViewBaseConfig].name : is(table, SQL) ? undefined : getTableName(table)) && !((table2) => joins?.some(({ alias }) => alias === (table2[Table.Symbol.IsAlias] ? getTableName(table2) : table2[Table.Symbol.BaseName])))(f.field.table)) {
        const tableName = getTableName(f.field.table);
        throw new Error(`Your "${f.path.join("->")}" field references a column "${tableName}"."${f.field.name}", but the table "${tableName}" is not part of the query! Did you forget to join it?`);
      }
    }
    const isSingleTable = !joins || joins.length === 0;
    const withSql = this.buildWithCTE(withList);
    const distinctSql = distinct ? sql` distinct` : undefined;
    const selection = this.buildSelection(fieldsList, { isSingleTable });
    const tableSql = this.buildFromTable(table);
    const joinsSql = this.buildJoins(joins);
    const whereSql = where ? sql` where ${where}` : undefined;
    const havingSql = having ? sql` having ${having}` : undefined;
    const groupByList = [];
    if (groupBy) {
      for (const [index, groupByValue] of groupBy.entries()) {
        groupByList.push(groupByValue);
        if (index < groupBy.length - 1) {
          groupByList.push(sql`, `);
        }
      }
    }
    const groupBySql = groupByList.length > 0 ? sql` group by ${sql.join(groupByList)}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    const offsetSql = offset ? sql` offset ${offset}` : undefined;
    const finalQuery = sql`${withSql}select${distinctSql} ${selection} from ${tableSql}${joinsSql}${whereSql}${groupBySql}${havingSql}${orderBySql}${limitSql}${offsetSql}`;
    if (setOperators.length > 0) {
      return this.buildSetOperations(finalQuery, setOperators);
    }
    return finalQuery;
  }
  buildSetOperations(leftSelect, setOperators) {
    const [setOperator, ...rest] = setOperators;
    if (!setOperator) {
      throw new Error("Cannot pass undefined values to any set operator");
    }
    if (rest.length === 0) {
      return this.buildSetOperationQuery({ leftSelect, setOperator });
    }
    return this.buildSetOperations(this.buildSetOperationQuery({ leftSelect, setOperator }), rest);
  }
  buildSetOperationQuery({
    leftSelect,
    setOperator: { type, isAll, rightSelect, limit, orderBy, offset }
  }) {
    const leftChunk = sql`${leftSelect.getSQL()} `;
    const rightChunk = sql`${rightSelect.getSQL()}`;
    let orderBySql;
    if (orderBy && orderBy.length > 0) {
      const orderByValues = [];
      for (const singleOrderBy of orderBy) {
        if (is(singleOrderBy, SQLiteColumn)) {
          orderByValues.push(sql.identifier(singleOrderBy.name));
        } else if (is(singleOrderBy, SQL)) {
          for (let i = 0;i < singleOrderBy.queryChunks.length; i++) {
            const chunk = singleOrderBy.queryChunks[i];
            if (is(chunk, SQLiteColumn)) {
              singleOrderBy.queryChunks[i] = sql.identifier(this.casing.getColumnCasing(chunk));
            }
          }
          orderByValues.push(sql`${singleOrderBy}`);
        } else {
          orderByValues.push(sql`${singleOrderBy}`);
        }
      }
      orderBySql = sql` order by ${sql.join(orderByValues, sql`, `)}`;
    }
    const limitSql = typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : undefined;
    const operatorChunk = sql.raw(`${type} ${isAll ? "all " : ""}`);
    const offsetSql = offset ? sql` offset ${offset}` : undefined;
    return sql`${leftChunk}${operatorChunk}${rightChunk}${orderBySql}${limitSql}${offsetSql}`;
  }
  buildInsertQuery({
    table,
    values: valuesOrSelect,
    onConflict,
    returning,
    withList,
    select
  }) {
    const valuesSqlList = [];
    const columns = table[Table.Symbol.Columns];
    const colEntries = Object.entries(columns).filter(([_, col]) => !col.shouldDisableInsert());
    const insertOrder = colEntries.map(([, column]) => sql.identifier(this.casing.getColumnCasing(column)));
    if (select) {
      const select2 = valuesOrSelect;
      if (is(select2, SQL)) {
        valuesSqlList.push(select2);
      } else {
        valuesSqlList.push(select2.getSQL());
      }
    } else {
      const values = valuesOrSelect;
      valuesSqlList.push(sql.raw("values "));
      for (const [valueIndex, value] of values.entries()) {
        const valueList = [];
        for (const [fieldName, col] of colEntries) {
          const colValue = value[fieldName];
          if (colValue === undefined || is(colValue, Param) && colValue.value === undefined) {
            let defaultValue;
            if (col.default !== null && col.default !== undefined) {
              defaultValue = is(col.default, SQL) ? col.default : sql.param(col.default, col);
            } else if (col.defaultFn !== undefined) {
              const defaultFnResult = col.defaultFn();
              defaultValue = is(defaultFnResult, SQL) ? defaultFnResult : sql.param(defaultFnResult, col);
            } else if (!col.default && col.onUpdateFn !== undefined) {
              const onUpdateFnResult = col.onUpdateFn();
              defaultValue = is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col);
            } else {
              defaultValue = sql`null`;
            }
            valueList.push(defaultValue);
          } else {
            valueList.push(colValue);
          }
        }
        valuesSqlList.push(valueList);
        if (valueIndex < values.length - 1) {
          valuesSqlList.push(sql`, `);
        }
      }
    }
    const withSql = this.buildWithCTE(withList);
    const valuesSql = sql.join(valuesSqlList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const onConflictSql = onConflict?.length ? sql.join(onConflict) : undefined;
    return sql`${withSql}insert into ${table} ${insertOrder} ${valuesSql}${onConflictSql}${returningSql}`;
  }
  sqlToQuery(sql2, invokeSource) {
    return sql2.toQuery({
      casing: this.casing,
      escapeName: this.escapeName,
      escapeParam: this.escapeParam,
      escapeString: this.escapeString,
      invokeSource
    });
  }
  buildRelationalQuery({
    fullSchema,
    schema,
    tableNamesMap,
    table,
    tableConfig,
    queryConfig: config,
    tableAlias,
    nestedQueryRelation,
    joinOn
  }) {
    let selection = [];
    let limit, offset, orderBy = [], where;
    const joins = [];
    if (config === true) {
      const selectionEntries = Object.entries(tableConfig.columns);
      selection = selectionEntries.map(([key, value]) => ({
        dbKey: value.name,
        tsKey: key,
        field: aliasedTableColumn(value, tableAlias),
        relationTableTsKey: undefined,
        isJson: false,
        selection: []
      }));
    } else {
      const aliasedColumns = Object.fromEntries(Object.entries(tableConfig.columns).map(([key, value]) => [
        key,
        aliasedTableColumn(value, tableAlias)
      ]));
      if (config.where) {
        const whereSql = typeof config.where === "function" ? config.where(aliasedColumns, getOperators()) : config.where;
        where = whereSql && mapColumnsInSQLToAlias(whereSql, tableAlias);
      }
      const fieldsSelection = [];
      let selectedColumns = [];
      if (config.columns) {
        let isIncludeMode = false;
        for (const [field, value] of Object.entries(config.columns)) {
          if (value === undefined) {
            continue;
          }
          if (field in tableConfig.columns) {
            if (!isIncludeMode && value === true) {
              isIncludeMode = true;
            }
            selectedColumns.push(field);
          }
        }
        if (selectedColumns.length > 0) {
          selectedColumns = isIncludeMode ? selectedColumns.filter((c) => config.columns?.[c] === true) : Object.keys(tableConfig.columns).filter((key) => !selectedColumns.includes(key));
        }
      } else {
        selectedColumns = Object.keys(tableConfig.columns);
      }
      for (const field of selectedColumns) {
        const column = tableConfig.columns[field];
        fieldsSelection.push({ tsKey: field, value: column });
      }
      let selectedRelations = [];
      if (config.with) {
        selectedRelations = Object.entries(config.with).filter((entry) => !!entry[1]).map(([tsKey, queryConfig]) => ({
          tsKey,
          queryConfig,
          relation: tableConfig.relations[tsKey]
        }));
      }
      let extras;
      if (config.extras) {
        extras = typeof config.extras === "function" ? config.extras(aliasedColumns, { sql }) : config.extras;
        for (const [tsKey, value] of Object.entries(extras)) {
          fieldsSelection.push({
            tsKey,
            value: mapColumnsInAliasedSQLToAlias(value, tableAlias)
          });
        }
      }
      for (const { tsKey, value } of fieldsSelection) {
        selection.push({
          dbKey: is(value, SQL.Aliased) ? value.fieldAlias : tableConfig.columns[tsKey].name,
          tsKey,
          field: is(value, Column) ? aliasedTableColumn(value, tableAlias) : value,
          relationTableTsKey: undefined,
          isJson: false,
          selection: []
        });
      }
      let orderByOrig = typeof config.orderBy === "function" ? config.orderBy(aliasedColumns, getOrderByOperators()) : config.orderBy ?? [];
      if (!Array.isArray(orderByOrig)) {
        orderByOrig = [orderByOrig];
      }
      orderBy = orderByOrig.map((orderByValue) => {
        if (is(orderByValue, Column)) {
          return aliasedTableColumn(orderByValue, tableAlias);
        }
        return mapColumnsInSQLToAlias(orderByValue, tableAlias);
      });
      limit = config.limit;
      offset = config.offset;
      for (const {
        tsKey: selectedRelationTsKey,
        queryConfig: selectedRelationConfigValue,
        relation
      } of selectedRelations) {
        const normalizedRelation = normalizeRelation(schema, tableNamesMap, relation);
        const relationTableName = getTableUniqueName(relation.referencedTable);
        const relationTableTsName = tableNamesMap[relationTableName];
        const relationTableAlias = `${tableAlias}_${selectedRelationTsKey}`;
        const joinOn2 = and(...normalizedRelation.fields.map((field2, i) => eq(aliasedTableColumn(normalizedRelation.references[i], relationTableAlias), aliasedTableColumn(field2, tableAlias))));
        const builtRelation = this.buildRelationalQuery({
          fullSchema,
          schema,
          tableNamesMap,
          table: fullSchema[relationTableTsName],
          tableConfig: schema[relationTableTsName],
          queryConfig: is(relation, One) ? selectedRelationConfigValue === true ? { limit: 1 } : { ...selectedRelationConfigValue, limit: 1 } : selectedRelationConfigValue,
          tableAlias: relationTableAlias,
          joinOn: joinOn2,
          nestedQueryRelation: relation
        });
        const field = sql`(${builtRelation.sql})`.as(selectedRelationTsKey);
        selection.push({
          dbKey: selectedRelationTsKey,
          tsKey: selectedRelationTsKey,
          field,
          relationTableTsKey: relationTableTsName,
          isJson: true,
          selection: builtRelation.selection
        });
      }
    }
    if (selection.length === 0) {
      throw new DrizzleError({
        message: `No fields selected for table "${tableConfig.tsName}" ("${tableAlias}"). You need to have at least one item in "columns", "with" or "extras". If you need to select all columns, omit the "columns" key or set it to undefined.`
      });
    }
    let result;
    where = and(joinOn, where);
    if (nestedQueryRelation) {
      let field = sql`json_array(${sql.join(selection.map(({ field: field2 }) => is(field2, SQLiteColumn) ? sql.identifier(this.casing.getColumnCasing(field2)) : is(field2, SQL.Aliased) ? field2.sql : field2), sql`, `)})`;
      if (is(nestedQueryRelation, Many)) {
        field = sql`coalesce(json_group_array(${field}), json_array())`;
      }
      const nestedSelection = [
        {
          dbKey: "data",
          tsKey: "data",
          field: field.as("data"),
          isJson: true,
          relationTableTsKey: tableConfig.tsName,
          selection
        }
      ];
      const needsSubquery = limit !== undefined || offset !== undefined || orderBy.length > 0;
      if (needsSubquery) {
        result = this.buildSelectQuery({
          table: aliasedTable(table, tableAlias),
          fields: {},
          fieldsFlat: [
            {
              path: [],
              field: sql.raw("*")
            }
          ],
          where,
          limit,
          offset,
          orderBy,
          setOperators: []
        });
        where = undefined;
        limit = undefined;
        offset = undefined;
        orderBy = undefined;
      } else {
        result = aliasedTable(table, tableAlias);
      }
      result = this.buildSelectQuery({
        table: is(result, SQLiteTable) ? result : new Subquery(result, {}, tableAlias),
        fields: {},
        fieldsFlat: nestedSelection.map(({ field: field2 }) => ({
          path: [],
          field: is(field2, Column) ? aliasedTableColumn(field2, tableAlias) : field2
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    } else {
      result = this.buildSelectQuery({
        table: aliasedTable(table, tableAlias),
        fields: {},
        fieldsFlat: selection.map(({ field }) => ({
          path: [],
          field: is(field, Column) ? aliasedTableColumn(field, tableAlias) : field
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    }
    return {
      tableTsKey: tableConfig.tsName,
      sql: result,
      selection
    };
  }
}

class SQLiteSyncDialect extends SQLiteDialect {
  static [entityKind] = "SQLiteSyncDialect";
  migrate(migrations, session, config) {
    const migrationsTable = config === undefined ? "__drizzle_migrations" : typeof config === "string" ? "__drizzle_migrations" : config.migrationsTable ?? "__drizzle_migrations";
    const migrationTableCreate = sql`
			CREATE TABLE IF NOT EXISTS ${sql.identifier(migrationsTable)} (
				id SERIAL PRIMARY KEY,
				hash text NOT NULL,
				created_at numeric
			)
		`;
    session.run(migrationTableCreate);
    const dbMigrations = session.values(sql`SELECT id, hash, created_at FROM ${sql.identifier(migrationsTable)} ORDER BY created_at DESC LIMIT 1`);
    const lastDbMigration = dbMigrations[0] ?? undefined;
    session.run(sql`BEGIN`);
    try {
      for (const migration of migrations) {
        if (!lastDbMigration || Number(lastDbMigration[2]) < migration.folderMillis) {
          for (const stmt of migration.sql) {
            session.run(sql.raw(stmt));
          }
          session.run(sql`INSERT INTO ${sql.identifier(migrationsTable)} ("hash", "created_at") VALUES(${migration.hash}, ${migration.folderMillis})`);
        }
      }
      session.run(sql`COMMIT`);
    } catch (e) {
      session.run(sql`ROLLBACK`);
      throw e;
    }
  }
}

// node_modules/drizzle-orm/query-builders/query-builder.js
class TypedQueryBuilder {
  static [entityKind] = "TypedQueryBuilder";
  getSelectedFields() {
    return this._.selectedFields;
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/select.js
class SQLiteSelectBuilder {
  static [entityKind] = "SQLiteSelectBuilder";
  fields;
  session;
  dialect;
  withList;
  distinct;
  constructor(config) {
    this.fields = config.fields;
    this.session = config.session;
    this.dialect = config.dialect;
    this.withList = config.withList;
    this.distinct = config.distinct;
  }
  from(source) {
    const isPartialSelect = !!this.fields;
    let fields;
    if (this.fields) {
      fields = this.fields;
    } else if (is(source, Subquery)) {
      fields = Object.fromEntries(Object.keys(source._.selectedFields).map((key) => [key, source[key]]));
    } else if (is(source, SQLiteViewBase)) {
      fields = source[ViewBaseConfig].selectedFields;
    } else if (is(source, SQL)) {
      fields = {};
    } else {
      fields = getTableColumns(source);
    }
    return new SQLiteSelectBase({
      table: source,
      fields,
      isPartialSelect,
      session: this.session,
      dialect: this.dialect,
      withList: this.withList,
      distinct: this.distinct
    });
  }
}

class SQLiteSelectQueryBuilderBase extends TypedQueryBuilder {
  static [entityKind] = "SQLiteSelectQueryBuilder";
  _;
  config;
  joinsNotNullableMap;
  tableName;
  isPartialSelect;
  session;
  dialect;
  cacheConfig = undefined;
  usedTables = /* @__PURE__ */ new Set;
  constructor({ table, fields, isPartialSelect, session, dialect, withList, distinct }) {
    super();
    this.config = {
      withList,
      table,
      fields: { ...fields },
      distinct,
      setOperators: []
    };
    this.isPartialSelect = isPartialSelect;
    this.session = session;
    this.dialect = dialect;
    this._ = {
      selectedFields: fields,
      config: this.config
    };
    this.tableName = getTableLikeName(table);
    this.joinsNotNullableMap = typeof this.tableName === "string" ? { [this.tableName]: true } : {};
    for (const item of extractUsedTable(table))
      this.usedTables.add(item);
  }
  getUsedTables() {
    return [...this.usedTables];
  }
  createJoin(joinType) {
    return (table, on) => {
      const baseTableName = this.tableName;
      const tableName = getTableLikeName(table);
      for (const item of extractUsedTable(table))
        this.usedTables.add(item);
      if (typeof tableName === "string" && this.config.joins?.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (!this.isPartialSelect) {
        if (Object.keys(this.joinsNotNullableMap).length === 1 && typeof baseTableName === "string") {
          this.config.fields = {
            [baseTableName]: this.config.fields
          };
        }
        if (typeof tableName === "string" && !is(table, SQL)) {
          const selection = is(table, Subquery) ? table._.selectedFields : is(table, View) ? table[ViewBaseConfig].selectedFields : table[Table.Symbol.Columns];
          this.config.fields[tableName] = selection;
        }
      }
      if (typeof on === "function") {
        on = on(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
      }
      if (!this.config.joins) {
        this.config.joins = [];
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      if (typeof tableName === "string") {
        switch (joinType) {
          case "left": {
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
          case "right": {
            this.joinsNotNullableMap = Object.fromEntries(Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false]));
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "cross":
          case "inner": {
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "full": {
            this.joinsNotNullableMap = Object.fromEntries(Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false]));
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
        }
      }
      return this;
    };
  }
  leftJoin = this.createJoin("left");
  rightJoin = this.createJoin("right");
  innerJoin = this.createJoin("inner");
  fullJoin = this.createJoin("full");
  crossJoin = this.createJoin("cross");
  createSetOperator(type, isAll) {
    return (rightSelection) => {
      const rightSelect = typeof rightSelection === "function" ? rightSelection(getSQLiteSetOperators()) : rightSelection;
      if (!haveSameKeys(this.getSelectedFields(), rightSelect.getSelectedFields())) {
        throw new Error("Set operator error (union / intersect / except): selected fields are not the same or are in a different order");
      }
      this.config.setOperators.push({ type, isAll, rightSelect });
      return this;
    };
  }
  union = this.createSetOperator("union", false);
  unionAll = this.createSetOperator("union", true);
  intersect = this.createSetOperator("intersect", false);
  except = this.createSetOperator("except", false);
  addSetOperators(setOperators) {
    this.config.setOperators.push(...setOperators);
    return this;
  }
  where(where) {
    if (typeof where === "function") {
      where = where(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
    }
    this.config.where = where;
    return this;
  }
  having(having) {
    if (typeof having === "function") {
      having = having(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
    }
    this.config.having = having;
    return this;
  }
  groupBy(...columns) {
    if (typeof columns[0] === "function") {
      const groupBy = columns[0](new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      this.config.groupBy = Array.isArray(groupBy) ? groupBy : [groupBy];
    } else {
      this.config.groupBy = columns;
    }
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    } else {
      const orderByArray = columns;
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    }
    return this;
  }
  limit(limit) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).limit = limit;
    } else {
      this.config.limit = limit;
    }
    return this;
  }
  offset(offset) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).offset = offset;
    } else {
      this.config.offset = offset;
    }
    return this;
  }
  getSQL() {
    return this.dialect.buildSelectQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  as(alias) {
    const usedTables = [];
    usedTables.push(...extractUsedTable(this.config.table));
    if (this.config.joins) {
      for (const it of this.config.joins)
        usedTables.push(...extractUsedTable(it.table));
    }
    return new Proxy(new Subquery(this.getSQL(), this.config.fields, alias, false, [...new Set(usedTables)]), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
  }
  getSelectedFields() {
    return new Proxy(this.config.fields, new SelectionProxyHandler({ alias: this.tableName, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
  }
  $dynamic() {
    return this;
  }
}

class SQLiteSelectBase extends SQLiteSelectQueryBuilderBase {
  static [entityKind] = "SQLiteSelect";
  _prepare(isOneTimeQuery = true) {
    if (!this.session) {
      throw new Error("Cannot execute a query on a query builder. Please use a database instance instead.");
    }
    const fieldsList = orderSelectedFields(this.config.fields);
    const query = this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), fieldsList, "all", true, undefined, {
      type: "select",
      tables: [...this.usedTables]
    }, this.cacheConfig);
    query.joinsNotNullableMap = this.joinsNotNullableMap;
    return query;
  }
  $withCache(config) {
    this.cacheConfig = config === undefined ? { config: {}, enable: true, autoInvalidate: true } : config === false ? { enable: false } : { enable: true, autoInvalidate: true, ...config };
    return this;
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.all();
  }
}
applyMixins(SQLiteSelectBase, [QueryPromise]);
function createSetOperator(type, isAll) {
  return (leftSelect, rightSelect, ...restSelects) => {
    const setOperators = [rightSelect, ...restSelects].map((select) => ({
      type,
      isAll,
      rightSelect: select
    }));
    for (const setOperator of setOperators) {
      if (!haveSameKeys(leftSelect.getSelectedFields(), setOperator.rightSelect.getSelectedFields())) {
        throw new Error("Set operator error (union / intersect / except): selected fields are not the same or are in a different order");
      }
    }
    return leftSelect.addSetOperators(setOperators);
  };
}
var getSQLiteSetOperators = () => ({
  union,
  unionAll,
  intersect,
  except
});
var union = createSetOperator("union", false);
var unionAll = createSetOperator("union", true);
var intersect = createSetOperator("intersect", false);
var except = createSetOperator("except", false);

// node_modules/drizzle-orm/sqlite-core/query-builders/query-builder.js
class QueryBuilder {
  static [entityKind] = "SQLiteQueryBuilder";
  dialect;
  dialectConfig;
  constructor(dialect) {
    this.dialect = is(dialect, SQLiteDialect) ? dialect : undefined;
    this.dialectConfig = is(dialect, SQLiteDialect) ? undefined : dialect;
  }
  $with = (alias, selection) => {
    const queryBuilder = this;
    const as = (qb) => {
      if (typeof qb === "function") {
        qb = qb(queryBuilder);
      }
      return new Proxy(new WithSubquery(qb.getSQL(), selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}), alias, true), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
    };
    return { as };
  };
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: undefined,
        dialect: self.getDialect(),
        withList: queries
      });
    }
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: undefined,
        dialect: self.getDialect(),
        withList: queries,
        distinct: true
      });
    }
    return { select, selectDistinct };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? undefined, session: undefined, dialect: this.getDialect() });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? undefined,
      session: undefined,
      dialect: this.getDialect(),
      distinct: true
    });
  }
  getDialect() {
    if (!this.dialect) {
      this.dialect = new SQLiteSyncDialect(this.dialectConfig);
    }
    return this.dialect;
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/insert.js
class SQLiteInsertBuilder {
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteInsertBuilder";
  values(values) {
    values = Array.isArray(values) ? values : [values];
    if (values.length === 0) {
      throw new Error("values() must be called with at least one value");
    }
    const mappedValues = values.map((entry) => {
      const result = {};
      const cols = this.table[Table.Symbol.Columns];
      for (const colKey of Object.keys(entry)) {
        const colValue = entry[colKey];
        result[colKey] = is(colValue, SQL) ? colValue : new Param(colValue, cols[colKey]);
      }
      return result;
    });
    return new SQLiteInsertBase(this.table, mappedValues, this.session, this.dialect, this.withList);
  }
  select(selectQuery) {
    const select = typeof selectQuery === "function" ? selectQuery(new QueryBuilder) : selectQuery;
    if (!is(select, SQL) && !haveSameKeys(this.table[Columns], select._.selectedFields)) {
      throw new Error("Insert select error: selected fields are not the same or are in a different order compared to the table definition");
    }
    return new SQLiteInsertBase(this.table, select, this.session, this.dialect, this.withList, true);
  }
}

class SQLiteInsertBase extends QueryPromise {
  constructor(table, values, session, dialect, withList, select) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { table, values, withList, select };
  }
  static [entityKind] = "SQLiteInsert";
  config;
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  onConflictDoNothing(config = {}) {
    if (!this.config.onConflict)
      this.config.onConflict = [];
    if (config.target === undefined) {
      this.config.onConflict.push(sql` on conflict do nothing`);
    } else {
      const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
      const whereSql = config.where ? sql` where ${config.where}` : sql``;
      this.config.onConflict.push(sql` on conflict ${targetSql} do nothing${whereSql}`);
    }
    return this;
  }
  onConflictDoUpdate(config) {
    if (config.where && (config.targetWhere || config.setWhere)) {
      throw new Error('You cannot use both "where" and "targetWhere"/"setWhere" at the same time - "where" is deprecated, use "targetWhere" or "setWhere" instead.');
    }
    if (!this.config.onConflict)
      this.config.onConflict = [];
    const whereSql = config.where ? sql` where ${config.where}` : undefined;
    const targetWhereSql = config.targetWhere ? sql` where ${config.targetWhere}` : undefined;
    const setWhereSql = config.setWhere ? sql` where ${config.setWhere}` : undefined;
    const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
    const setSql = this.dialect.buildUpdateSet(this.config.table, mapUpdateSet(this.config.table, config.set));
    this.config.onConflict.push(sql` on conflict ${targetSql}${targetWhereSql} do update set ${setSql}${whereSql}${setWhereSql}`);
    return this;
  }
  getSQL() {
    return this.dialect.buildInsertQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "insert",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/update.js
class SQLiteUpdateBuilder {
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteUpdateBuilder";
  set(values) {
    return new SQLiteUpdateBase(this.table, mapUpdateSet(this.table, values), this.session, this.dialect, this.withList);
  }
}

class SQLiteUpdateBase extends QueryPromise {
  constructor(table, set, session, dialect, withList) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { set, table, withList, joins: [] };
  }
  static [entityKind] = "SQLiteUpdate";
  config;
  from(source) {
    this.config.from = source;
    return this;
  }
  createJoin(joinType) {
    return (table, on) => {
      const tableName = getTableLikeName(table);
      if (typeof tableName === "string" && this.config.joins.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (typeof on === "function") {
        const from = this.config.from ? is(table, SQLiteTable) ? table[Table.Symbol.Columns] : is(table, Subquery) ? table._.selectedFields : is(table, SQLiteViewBase) ? table[ViewBaseConfig].selectedFields : undefined : undefined;
        on = on(new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })), from && new Proxy(from, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      return this;
    };
  }
  leftJoin = this.createJoin("left");
  rightJoin = this.createJoin("right");
  innerJoin = this.createJoin("inner");
  fullJoin = this.createJoin("full");
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  getSQL() {
    return this.dialect.buildUpdateQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "insert",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/count.js
class SQLiteCountBuilder extends SQL {
  constructor(params) {
    super(SQLiteCountBuilder.buildEmbeddedCount(params.source, params.filters).queryChunks);
    this.params = params;
    this.session = params.session;
    this.sql = SQLiteCountBuilder.buildCount(params.source, params.filters);
  }
  sql;
  static [entityKind] = "SQLiteCountBuilderAsync";
  [Symbol.toStringTag] = "SQLiteCountBuilderAsync";
  session;
  static buildEmbeddedCount(source, filters) {
    return sql`(select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters})`;
  }
  static buildCount(source, filters) {
    return sql`select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters}`;
  }
  then(onfulfilled, onrejected) {
    return Promise.resolve(this.session.count(this.sql)).then(onfulfilled, onrejected);
  }
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
  finally(onFinally) {
    return this.then((value) => {
      onFinally?.();
      return value;
    }, (reason) => {
      onFinally?.();
      throw reason;
    });
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/query.js
class RelationalQueryBuilder {
  constructor(mode, fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session) {
    this.mode = mode;
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
  }
  static [entityKind] = "SQLiteAsyncRelationalQueryBuilder";
  findMany(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? config : {}, "many") : new SQLiteRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? config : {}, "many");
  }
  findFirst(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? { ...config, limit: 1 } : { limit: 1 }, "first") : new SQLiteRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? { ...config, limit: 1 } : { limit: 1 }, "first");
  }
}

class SQLiteRelationalQuery extends QueryPromise {
  constructor(fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session, config, mode) {
    super();
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
    this.config = config;
    this.mode = mode;
  }
  static [entityKind] = "SQLiteAsyncRelationalQuery";
  mode;
  getSQL() {
    return this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    }).sql;
  }
  _prepare(isOneTimeQuery = false) {
    const { query, builtQuery } = this._toSQL();
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](builtQuery, undefined, this.mode === "first" ? "get" : "all", true, (rawRows, mapColumnValue) => {
      const rows = rawRows.map((row) => mapRelationalRow(this.schema, this.tableConfig, row, query.selection, mapColumnValue));
      if (this.mode === "first") {
        return rows[0];
      }
      return rows;
    });
  }
  prepare() {
    return this._prepare(false);
  }
  _toSQL() {
    const query = this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    });
    const builtQuery = this.dialect.sqlToQuery(query.sql);
    return { query, builtQuery };
  }
  toSQL() {
    return this._toSQL().builtQuery;
  }
  executeRaw() {
    if (this.mode === "first") {
      return this._prepare(false).get();
    }
    return this._prepare(false).all();
  }
  async execute() {
    return this.executeRaw();
  }
}

class SQLiteSyncRelationalQuery extends SQLiteRelationalQuery {
  static [entityKind] = "SQLiteSyncRelationalQuery";
  sync() {
    return this.executeRaw();
  }
}

// node_modules/drizzle-orm/sqlite-core/query-builders/raw.js
class SQLiteRaw extends QueryPromise {
  constructor(execute, getSQL, action, dialect, mapBatchResult) {
    super();
    this.execute = execute;
    this.getSQL = getSQL;
    this.dialect = dialect;
    this.mapBatchResult = mapBatchResult;
    this.config = { action };
  }
  static [entityKind] = "SQLiteRaw";
  config;
  getQuery() {
    return { ...this.dialect.sqlToQuery(this.getSQL()), method: this.config.action };
  }
  mapResult(result, isFromBatch) {
    return isFromBatch ? this.mapBatchResult(result) : result;
  }
  _prepare() {
    return this;
  }
  isResponseInArrayMode() {
    return false;
  }
}

// node_modules/drizzle-orm/sqlite-core/db.js
class BaseSQLiteDatabase {
  constructor(resultKind, dialect, session, schema) {
    this.resultKind = resultKind;
    this.dialect = dialect;
    this.session = session;
    this._ = schema ? {
      schema: schema.schema,
      fullSchema: schema.fullSchema,
      tableNamesMap: schema.tableNamesMap
    } : {
      schema: undefined,
      fullSchema: {},
      tableNamesMap: {}
    };
    this.query = {};
    const query = this.query;
    if (this._.schema) {
      for (const [tableName, columns] of Object.entries(this._.schema)) {
        query[tableName] = new RelationalQueryBuilder(resultKind, schema.fullSchema, this._.schema, this._.tableNamesMap, schema.fullSchema[tableName], columns, dialect, session);
      }
    }
    this.$cache = { invalidate: async (_params) => {} };
  }
  static [entityKind] = "BaseSQLiteDatabase";
  query;
  $with = (alias, selection) => {
    const self = this;
    const as = (qb) => {
      if (typeof qb === "function") {
        qb = qb(new QueryBuilder(self.dialect));
      }
      return new Proxy(new WithSubquery(qb.getSQL(), selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}), alias, true), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
    };
    return { as };
  };
  $count(source, filters) {
    return new SQLiteCountBuilder({ source, filters, session: this.session });
  }
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: self.session,
        dialect: self.dialect,
        withList: queries
      });
    }
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: self.session,
        dialect: self.dialect,
        withList: queries,
        distinct: true
      });
    }
    function update(table) {
      return new SQLiteUpdateBuilder(table, self.session, self.dialect, queries);
    }
    function insert(into) {
      return new SQLiteInsertBuilder(into, self.session, self.dialect, queries);
    }
    function delete_(from) {
      return new SQLiteDeleteBase(from, self.session, self.dialect, queries);
    }
    return { select, selectDistinct, update, insert, delete: delete_ };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? undefined, session: this.session, dialect: this.dialect });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? undefined,
      session: this.session,
      dialect: this.dialect,
      distinct: true
    });
  }
  update(table) {
    return new SQLiteUpdateBuilder(table, this.session, this.dialect);
  }
  $cache;
  insert(into) {
    return new SQLiteInsertBuilder(into, this.session, this.dialect);
  }
  delete(from) {
    return new SQLiteDeleteBase(from, this.session, this.dialect);
  }
  run(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.run(sequel), () => sequel, "run", this.dialect, this.session.extractRawRunValueFromBatchResult.bind(this.session));
    }
    return this.session.run(sequel);
  }
  all(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.all(sequel), () => sequel, "all", this.dialect, this.session.extractRawAllValueFromBatchResult.bind(this.session));
    }
    return this.session.all(sequel);
  }
  get(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.get(sequel), () => sequel, "get", this.dialect, this.session.extractRawGetValueFromBatchResult.bind(this.session));
    }
    return this.session.get(sequel);
  }
  values(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.values(sequel), () => sequel, "values", this.dialect, this.session.extractRawValuesValueFromBatchResult.bind(this.session));
    }
    return this.session.values(sequel);
  }
  transaction(transaction, config) {
    return this.session.transaction(transaction, config);
  }
}

// node_modules/drizzle-orm/cache/core/cache.js
class Cache {
  static [entityKind] = "Cache";
}

class NoopCache extends Cache {
  strategy() {
    return "all";
  }
  static [entityKind] = "NoopCache";
  async get(_key) {
    return;
  }
  async put(_hashedQuery, _response, _tables, _config) {}
  async onMutate(_params) {}
}
async function hashQuery(sql, params) {
  const dataToHash = `${sql}-${JSON.stringify(params)}`;
  const encoder = new TextEncoder;
  const data = encoder.encode(dataToHash);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = [...new Uint8Array(hashBuffer)];
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}

// node_modules/drizzle-orm/sqlite-core/session.js
class ExecuteResultSync extends QueryPromise {
  constructor(resultCb) {
    super();
    this.resultCb = resultCb;
  }
  static [entityKind] = "ExecuteResultSync";
  async execute() {
    return this.resultCb();
  }
  sync() {
    return this.resultCb();
  }
}

class SQLitePreparedQuery {
  constructor(mode, executeMethod, query, cache, queryMetadata, cacheConfig) {
    this.mode = mode;
    this.executeMethod = executeMethod;
    this.query = query;
    this.cache = cache;
    this.queryMetadata = queryMetadata;
    this.cacheConfig = cacheConfig;
    if (cache && cache.strategy() === "all" && cacheConfig === undefined) {
      this.cacheConfig = { enable: true, autoInvalidate: true };
    }
    if (!this.cacheConfig?.enable) {
      this.cacheConfig = undefined;
    }
  }
  static [entityKind] = "PreparedQuery";
  joinsNotNullableMap;
  async queryWithCache(queryString, params, query) {
    if (this.cache === undefined || is(this.cache, NoopCache) || this.queryMetadata === undefined) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.cacheConfig && !this.cacheConfig.enable) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if ((this.queryMetadata.type === "insert" || this.queryMetadata.type === "update" || this.queryMetadata.type === "delete") && this.queryMetadata.tables.length > 0) {
      try {
        const [res] = await Promise.all([
          query(),
          this.cache.onMutate({ tables: this.queryMetadata.tables })
        ]);
        return res;
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (!this.cacheConfig) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.queryMetadata.type === "select") {
      const fromCache = await this.cache.get(this.cacheConfig.tag ?? await hashQuery(queryString, params), this.queryMetadata.tables, this.cacheConfig.tag !== undefined, this.cacheConfig.autoInvalidate);
      if (fromCache === undefined) {
        let result;
        try {
          result = await query();
        } catch (e) {
          throw new DrizzleQueryError(queryString, params, e);
        }
        await this.cache.put(this.cacheConfig.tag ?? await hashQuery(queryString, params), result, this.cacheConfig.autoInvalidate ? this.queryMetadata.tables : [], this.cacheConfig.tag !== undefined, this.cacheConfig.config);
        return result;
      }
      return fromCache;
    }
    try {
      return await query();
    } catch (e) {
      throw new DrizzleQueryError(queryString, params, e);
    }
  }
  getQuery() {
    return this.query;
  }
  mapRunResult(result, _isFromBatch) {
    return result;
  }
  mapAllResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  mapGetResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  execute(placeholderValues) {
    if (this.mode === "async") {
      return this[this.executeMethod](placeholderValues);
    }
    return new ExecuteResultSync(() => this[this.executeMethod](placeholderValues));
  }
  mapResult(response, isFromBatch) {
    switch (this.executeMethod) {
      case "run": {
        return this.mapRunResult(response, isFromBatch);
      }
      case "all": {
        return this.mapAllResult(response, isFromBatch);
      }
      case "get": {
        return this.mapGetResult(response, isFromBatch);
      }
    }
  }
}

class SQLiteSession {
  constructor(dialect) {
    this.dialect = dialect;
  }
  static [entityKind] = "SQLiteSession";
  prepareOneTimeQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig) {
    return this.prepareQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig);
  }
  run(query) {
    const staticQuery = this.dialect.sqlToQuery(query);
    try {
      return this.prepareOneTimeQuery(staticQuery, undefined, "run", false).run();
    } catch (err) {
      throw new DrizzleError({ cause: err, message: `Failed to run the query '${staticQuery.sql}'` });
    }
  }
  extractRawRunValueFromBatchResult(result) {
    return result;
  }
  all(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).all();
  }
  extractRawAllValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  get(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).get();
  }
  extractRawGetValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  values(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).values();
  }
  async count(sql) {
    const result = await this.values(sql);
    return result[0][0];
  }
  extractRawValuesValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
}

class SQLiteTransaction extends BaseSQLiteDatabase {
  constructor(resultType, dialect, session, schema, nestedIndex = 0) {
    super(resultType, dialect, session, schema);
    this.schema = schema;
    this.nestedIndex = nestedIndex;
  }
  static [entityKind] = "SQLiteTransaction";
  rollback() {
    throw new TransactionRollbackError;
  }
}

// node_modules/drizzle-orm/bun-sqlite/session.js
class SQLiteBunSession extends SQLiteSession {
  constructor(client, dialect, schema, options = {}) {
    super(dialect);
    this.client = client;
    this.schema = schema;
    this.logger = options.logger ?? new NoopLogger;
  }
  static [entityKind] = "SQLiteBunSession";
  logger;
  exec(query) {
    this.client.exec(query);
  }
  prepareQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper) {
    const stmt = this.client.prepare(query.sql);
    return new PreparedQuery(stmt, query, this.logger, fields, executeMethod, isResponseInArrayMode, customResultMapper);
  }
  transaction(transaction, config = {}) {
    const tx = new SQLiteBunTransaction("sync", this.dialect, this, this.schema);
    let result;
    const nativeTx = this.client.transaction(() => {
      result = transaction(tx);
    });
    nativeTx[config.behavior ?? "deferred"]();
    return result;
  }
}

class SQLiteBunTransaction extends SQLiteTransaction {
  static [entityKind] = "SQLiteBunTransaction";
  transaction(transaction) {
    const savepointName = `sp${this.nestedIndex}`;
    const tx = new SQLiteBunTransaction("sync", this.dialect, this.session, this.schema, this.nestedIndex + 1);
    this.session.run(sql.raw(`savepoint ${savepointName}`));
    try {
      const result = transaction(tx);
      this.session.run(sql.raw(`release savepoint ${savepointName}`));
      return result;
    } catch (err) {
      this.session.run(sql.raw(`rollback to savepoint ${savepointName}`));
      throw err;
    }
  }
}

class PreparedQuery extends SQLitePreparedQuery {
  constructor(stmt, query, logger, fields, executeMethod, _isResponseInArrayMode, customResultMapper) {
    super("sync", executeMethod, query);
    this.stmt = stmt;
    this.logger = logger;
    this.fields = fields;
    this._isResponseInArrayMode = _isResponseInArrayMode;
    this.customResultMapper = customResultMapper;
  }
  static [entityKind] = "SQLiteBunPreparedQuery";
  run(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return this.stmt.run(...params);
  }
  all(placeholderValues) {
    const { fields, query, logger, joinsNotNullableMap, stmt, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      const params = fillPlaceholders(query.params, placeholderValues ?? {});
      logger.logQuery(query.sql, params);
      return stmt.all(...params);
    }
    const rows = this.values(placeholderValues);
    if (customResultMapper) {
      return customResultMapper(rows);
    }
    return rows.map((row) => mapResultRow(fields, row, joinsNotNullableMap));
  }
  get(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    const row = this.stmt.values(...params)[0];
    if (!row) {
      return;
    }
    const { fields, joinsNotNullableMap, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      return row;
    }
    if (customResultMapper) {
      return customResultMapper([row]);
    }
    return mapResultRow(fields, row, joinsNotNullableMap);
  }
  values(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return this.stmt.values(...params);
  }
  isResponseInArrayMode() {
    return this._isResponseInArrayMode;
  }
}

// node_modules/drizzle-orm/bun-sqlite/driver.js
class BunSQLiteDatabase extends BaseSQLiteDatabase {
  static [entityKind] = "BunSQLiteDatabase";
}
function construct(client, config = {}) {
  const dialect = new SQLiteSyncDialect({ casing: config.casing });
  let logger;
  if (config.logger === true) {
    logger = new DefaultLogger;
  } else if (config.logger !== false) {
    logger = config.logger;
  }
  let schema;
  if (config.schema) {
    const tablesConfig = extractTablesRelationalConfig(config.schema, createTableRelationsHelpers);
    schema = {
      fullSchema: config.schema,
      schema: tablesConfig.tables,
      tableNamesMap: tablesConfig.tableNamesMap
    };
  }
  const session = new SQLiteBunSession(client, dialect, schema, { logger });
  const db = new BunSQLiteDatabase("sync", dialect, session, schema);
  db.$client = client;
  return db;
}
function drizzle(...params) {
  if (params[0] === undefined || typeof params[0] === "string") {
    const instance = params[0] === undefined ? new Database : new Database(params[0]);
    return construct(instance, params[1]);
  }
  if (isConfig(params[0])) {
    const { connection, client, ...drizzleConfig } = params[0];
    if (client)
      return construct(client, drizzleConfig);
    if (typeof connection === "object") {
      const { source, ...opts } = connection;
      const options = Object.values(opts).filter((v) => v !== undefined).length ? opts : undefined;
      const instance2 = new Database(source, options);
      return construct(instance2, drizzleConfig);
    }
    const instance = new Database(connection);
    return construct(instance, drizzleConfig);
  }
  return construct(params[0], params[1]);
}
((drizzle2) => {
  function mock(config) {
    return construct({}, config);
  }
  drizzle2.mock = mock;
})(drizzle || (drizzle = {}));

// server-main.ts
import {
  appendFileSync,
  existsSync as existsSync2,
  mkdirSync as mkdirSync2,
  readdirSync as readdirSync2,
  readFileSync as readFileSync2,
  renameSync,
  statSync as statSync2,
  unlinkSync,
  writeFileSync as writeFileSync2
} from "fs";
import { createHash as createHash2 } from "crypto";
import { dirname, join as join2, normalize, resolve, sep } from "path";

// node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer2 = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer2;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// node_modules/zod/v4/core/versions.js
var version2 = {
  major: 4,
  minor: 4,
  patch: 3
};

// node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version2;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process2(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process2(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process2(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process2(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process2(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process2(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process2(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process2(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process2(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process2(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process2(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process2(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process2(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process2(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
// node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union2([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union2(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
// shim/space-sdk/index.ts
function defineAction(def) {
  return def;
}
function definePrivilegedContracts(contracts) {
  const out = {};
  for (const [name, def] of Object.entries(contracts)) {
    out[name] = { ...def, name };
  }
  return out;
}
function definePrivilegedHandlers(_contracts, handlers) {
  return handlers;
}

// server/src/privileged.ts
import { spawn } from "child_process";
import { createHash } from "crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
var clipEngine = definePrivilegedContracts({
  analyzeSource: {
    request: object({ url: string2(), cacheDir: string2(), quality: _enum(["data", "fast", "hd"]), captionLang: string2(), captionsOn: boolean2().optional(), captionsOnly: boolean2().optional(), deviceId: string2().optional() }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      title: string2().nullable(),
      uploader: string2().nullable(),
      durationSec: number2().nullable(),
      isLive: boolean2(),
      thumbnailUrl: string2().nullable(),
      heatmap: array(object({ start: number2(), end: number2(), value: number2() })),
      chapters: array(object({ start: number2(), title: string2() })),
      cues: array(object({ start: number2(), end: number2(), text: string2() })),
      captionLang: string2().nullable(),
      streamUrls: array(string2()),
      dataUrls: array(string2()),
      previewUrls: array(string2()),
      liveEdgeSq: number2().nullable(),
      liveSegDur: number2().nullable(),
      viewers: number2().nullable(),
      startedAtSec: number2().nullable(),
      phoneSegment: boolean2().optional()
    }),
    timeoutMs: 45000
  },
  fetchSegment: {
    request: object({
      url: string2(),
      startSec: number2(),
      endSec: number2(),
      quality: _enum(["data", "fast", "hd"]),
      cacheDir: string2(),
      fileName: string2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      path: string2().nullable(),
      sizeBytes: number2(),
      width: number2(),
      height: number2(),
      durationSec: number2(),
      fromCache: boolean2()
    }),
    timeoutMs: 90000
  },
  saveUpload: {
    request: object({
      cacheDir: string2(),
      fileName: string2(),
      base64: string2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      path: string2().nullable(),
      sizeBytes: number2(),
      width: number2(),
      height: number2(),
      durationSec: number2()
    }),
    timeoutMs: 120000
  },
  renderClip: {
    request: object({
      segmentPath: string2(),
      segmentBase64: string2().nullable(),
      urls: array(string2()),
      chunkStartSec: number2(),
      chunkEndSec: number2(),
      offsetSec: number2(),
      durationSec: number2(),
      layout: string2(),
      layoutSettings: string2(),
      captionsOn: boolean2(),
      captionTemplate: string2(),
      captionSettings: string2(),
      cues: array(object({ start: number2(), end: number2(), text: string2() })),
      captionLang: string2().optional(),
      audioMode: string2().optional(),
      noCaptionFallback: boolean2().optional(),
      hook: string2(),
      hookStyle: string2(),
      hookTemplate: string2().nullable().optional(),
      hookSettings: string2().nullable().optional(),
      wholeClip: boolean2().optional(),
      watermark: string2(),
      progressBar: boolean2(),
      normalizeAudio: boolean2(),
      origGain: number2().optional(),
      voiceGain: number2().optional(),
      dubUrl: string2().nullable().optional(),
      dubBase64: string2().nullable().optional(),
      dubOffsetSec: number2().optional(),
      punchZoom: boolean2(),
      quality: _enum(["data", "fast", "hd"]),
      cacheDir: string2(),
      outName: string2(),
      returnBase64: boolean2(),
      progressOffsetSec: number2(),
      progressTotalSec: number2(),
      isLive: boolean2(),
      liveEdgeSq: number2().nullable(),
      liveSegDur: number2().nullable(),
      liveBackSec: number2(),
      clipDurationSec: number2(),
      deviceId: string2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable(),
      posterBase64: string2().nullable(),
      sizeBytes: number2(),
      width: number2(),
      height: number2(),
      durationSec: number2(),
      renderMs: number2(),
      path: string2().nullable(),
      hasAudio: boolean2(),
      audioMeanDb: number2().nullable(),
      cuesUsed: array(object({ start: number2(), end: number2(), text: string2() })).optional()
    }),
    timeoutMs: 900000
  },
  dubVoice: {
    request: object({
      lines: array(object({ start: number2(), end: number2(), text: string2() })),
      lang: _enum(["hi", "en"]),
      gender: _enum(["male", "female"]),
      speed: number2(),
      durationSec: number2(),
      cacheDir: string2(),
      deviceId: string2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable(),
      sizeBytes: number2(),
      durationSec: number2(),
      genMs: number2(),
      lineCount: number2(),
      audioMeanDb: number2().nullable()
    }),
    timeoutMs: 180000
  },
  downloadChunk: {
    request: object({
      urls: array(string2()),
      startSec: number2(),
      endSec: number2(),
      cacheDir: string2(),
      fileName: string2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      path: string2().nullable(),
      sizeBytes: number2(),
      durationSec: number2(),
      fromCache: boolean2(),
      base64: string2().nullable()
    }),
    timeoutMs: 120000
  },
  concatParts: {
    request: object({
      paths: array(string2()),
      partsBase64: array(string2()),
      cacheDir: string2(),
      outName: string2(),
      final: boolean2().optional(),
      partUrls: array(string2()).optional(),
      offset: number2().optional(),
      length: number2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable(),
      posterBase64: string2().nullable(),
      sizeBytes: number2(),
      width: number2(),
      height: number2(),
      durationSec: number2()
    }),
    timeoutMs: 120000
  },
  makeCover: {
    request: object({
      segmentPath: string2(),
      sourceBase64: string2().nullable(),
      urls: array(string2()),
      chunkStartSec: number2(),
      atSec: number2(),
      hook: string2(),
      cacheDir: string2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable()
    }),
    timeoutMs: 120000
  },
  probeSource: {
    request: object({ url: string2(), cacheDir: string2(), captionLang: string2().optional(), deviceId: string2().optional() }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      title: string2().nullable(),
      uploader: string2().nullable(),
      durationSec: number2().nullable(),
      isLive: boolean2(),
      viewers: number2().nullable(),
      startedAtSec: number2().nullable(),
      thumbnailUrl: string2().nullable(),
      frameBase64: string2().nullable(),
      frameAtSec: number2().nullable(),
      streamUrls: array(string2()),
      previewUrls: array(string2()),
      dataUrls: array(string2()),
      heatmap: array(object({ start: number2(), end: number2(), value: number2() })),
      chapters: array(object({ start: number2(), title: string2() })),
      cues: array(object({ start: number2(), end: number2(), text: string2() })),
      liveEdgeSq: number2().nullable(),
      liveSegDur: number2().nullable()
    }),
    timeoutMs: 30000
  },
  previewSegment: {
    request: object({
      url: string2(),
      streamUrls: array(string2()),
      startSec: number2(),
      endSec: number2(),
      cacheDir: string2(),
      deviceId: string2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable(),
      durationSec: number2(),
      sizeBytes: number2(),
      debug: string2()
    }),
    timeoutMs: 45000
  },
  filmstrip: {
    request: object({
      url: string2(),
      streamUrls: array(string2()).optional(),
      startSec: number2(),
      windowSec: number2(),
      cacheDir: string2(),
      deviceId: string2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      frames: array(object({ atSec: number2(), base64: string2() }))
    }),
    timeoutMs: 30000
  },
  layoutFrame: {
    request: object({
      url: string2(),
      streamUrls: array(string2()),
      atSec: number2(),
      cacheDir: string2(),
      deviceId: string2().optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      base64: string2().nullable(),
      atSec: number2(),
      width: number2(),
      height: number2(),
      debug: string2()
    }),
    timeoutMs: 30000
  },
  liveCatalog: {
    request: object({ cacheDir: string2() }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      streams: array(object({
        platform: _enum(["youtube", "twitch", "kick"]),
        title: string2(),
        streamer: string2(),
        category: string2().nullable(),
        kind: string2().nullable(),
        language: string2().nullable(),
        viewers: number2().nullable(),
        url: string2(),
        thumbnailUrl: string2().nullable(),
        startedAtSec: number2().nullable()
      }))
    }),
    timeoutMs: 30000
  },
  energyMoments: {
    request: object({
      urls: array(string2()),
      segmentPath: string2().nullable().optional(),
      segmentBase64: string2().nullable().optional(),
      isLive: boolean2(),
      liveEdgeSq: number2().nullable().optional(),
      liveSegDur: number2().nullable().optional(),
      durationSec: number2(),
      clipLengthSec: number2(),
      count: number2(),
      cacheDir: string2()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      picks: array(object({
        startSec: number2(),
        endSec: number2(),
        score: number2(),
        loudDb: number2(),
        scene: number2()
      })),
      capturePath: string2().nullable(),
      captureDurSec: number2(),
      scannedSec: number2(),
      debug: string2()
    }),
    timeoutMs: 300000
  }
});
function hostedYtDlpArgs() {
  const env = process.env;
  if (!env.CLIPKARO_HOSTED && !env.POT_PROVIDER_URL && !env.YTDLP_COOKIES_FILE)
    return [];
  const args = [];
  const runtimes = (env.YTDLP_JS_RUNTIMES ?? "deno,node").split(",").filter(Boolean);
  for (const rt of runtimes)
    args.push("--js-runtimes", rt.trim());
  if ((env.POT_MODE ?? "server") === "off") {} else if ((env.POT_MODE ?? "server") === "script") {
    args.push("--extractor-args", `youtubepot-bgutilscript:server_home=${env.POT_SERVER_HOME ?? "/app/bgutil"}`);
  } else {
    args.push("--extractor-args", `youtubepot-bgutilhttp:base_url=${env.POT_PROVIDER_URL ?? "http://127.0.0.1:4416"}`);
  }
  if (env.YTDLP_PO_TOKEN)
    args.push("--extractor-args", `youtube:po_token=${env.YTDLP_PO_TOKEN}`);
  if (env.YTDLP_COOKIES_FILE && existsSync(env.YTDLP_COOKIES_FILE))
    args.push("--cookies", env.YTDLP_COOKIES_FILE);
  if (env.CLIPKARO_INSECURE === "1")
    args.push("--no-check-certificates");
  return args;
}
function isYouTubeUrl(url) {
  return /youtube\.com|youtu\.be|youtube-nocookie\.com/i.test(url);
}
function run(cmd, args, opts = {}) {
  const isYtDlp = /(^|\/)yt-dlp$/.test(cmd) || args[0] === "-m" && args[1] === "yt_dlp" || (args[0] ?? "").endsWith("yt-dlp-zipapp");
  if (isYtDlp && !args.includes("--version")) {
    const extra = hostedYtDlpArgs();
    if (extra.length > 0) {
      const prefixLen = args[0] === "-m" && args[1] === "yt_dlp" ? 2 : (args[0] ?? "").endsWith("yt-dlp-zipapp") ? 1 : 0;
      args = [...args.slice(0, prefixLen), ...extra, ...args.slice(prefixLen)];
    }
  }
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      env: { ...process.env, ...opts.env ?? {} },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, opts.timeoutMs ?? 120000);
    child.stdout.on("data", (d) => {
      stdout += d.toString();
      if (stdout.length > 64 * 1024 * 1024)
        child.kill("SIGKILL");
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > 4 * 1024 * 1024)
        stderr = stderr.slice(-2 * 1024 * 1024);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: String(e) });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}
function ytdlpEnv(cacheDir) {
  const pylibs = join(cacheDir, "pylibs");
  const candidates = [
    pylibs,
    join(homedir(), ".local/lib/python3.12/site-packages"),
    "/home/hatch/.local/lib/python3.12/site-packages",
    "/root/.local/lib/python3.12/site-packages",
    process.env.PYTHONPATH ?? ""
  ];
  return { PYTHONPATH: [...new Set(candidates)].filter(Boolean).join(":") };
}
var ytDlpArgvCache = null;
async function ensureYtDlp(cacheDir) {
  if (ytDlpArgvCache)
    return ytDlpArgvCache;
  const argv = await ensureYtDlpInner(cacheDir);
  ytDlpArgvCache = argv;
  return argv;
}
async function ensureYtDlpInner(cacheDir) {
  mkdirSync(cacheDir, { recursive: true });
  const env = ytdlpEnv(cacheDir);
  const works = async (argv) => {
    const check = await run(argv[0], [...argv.slice(1), "--version"], {
      timeoutMs: 4000,
      env
    });
    return check.code === 0;
  };
  if (await works(["python3", "-m", "yt_dlp"]))
    return ["python3", "-m", "yt_dlp"];
  if (await works(["yt-dlp"]))
    return ["yt-dlp"];
  const zipapp = join(cacheDir, "yt-dlp-zipapp");
  if (existsSync(zipapp) && await works(["python3", zipapp]))
    return ["python3", zipapp];
  const failMarker = join(cacheDir, ".ytdlp-install-failed");
  try {
    if (existsSync(failMarker)) {
      const ageMs = Date.now() - statSync(failMarker).mtimeMs;
      if (ageMs < 15 * 60 * 1000) {
        const detail = readFileSync(failMarker, "utf8").slice(0, 300);
        throw new Error(`The download engine could not be installed on the server. Please retry. (${detail})`);
      }
    }
  } catch (e) {
    if (e instanceof Error && e.message.includes("could not be installed"))
      throw e;
  }
  const pylibs = join(cacheDir, "pylibs");
  const failures = [];
  const attempts = [
    {
      cmd: "pip3",
      args: ["install", "--break-system-packages", "--target", pylibs, "-U", "yt-dlp"]
    },
    {
      cmd: "python3",
      args: ["-m", "pip", "install", "--break-system-packages", "--target", pylibs, "-U", "yt-dlp"]
    },
    {
      cmd: "pip3",
      args: ["install", "--break-system-packages", "--target", pylibs, "yt-dlp"]
    }
  ];
  for (const attempt of attempts) {
    const install = await run(attempt.cmd, attempt.args, { timeoutMs: 240000 });
    if (install.code === 0 && await works(["python3", "-m", "yt_dlp"]))
      return ["python3", "-m", "yt_dlp"];
    const tail = (install.stderr || install.stdout).trim().split(`
`).slice(-2).join(" ");
    failures.push(`${attempt.cmd}: ${tail.slice(0, 160)}`);
  }
  const dl = await run("curl", [
    "-fsSL",
    "--max-time",
    "120",
    "-o",
    zipapp,
    "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp"
  ], { timeoutMs: 150000 });
  if (dl.code === 0 && existsSync(zipapp) && await works(["python3", zipapp]))
    return ["python3", zipapp];
  failures.push(`zipapp: ${(dl.stderr || "").trim().split(`
`).slice(-2).join(" ").slice(0, 160)}`);
  try {
    writeFileSync(failMarker, failures.join(" | ").slice(0, 300));
  } catch {}
  throw new Error(`The download engine could not be installed on the server. Please retry. (${failures.join(" | ").slice(0, 400)})`);
}
async function probe(path) {
  const res = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,width,height",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    path
  ], { timeoutMs: 60000 });
  if (res.code !== 0)
    return null;
  try {
    const data = JSON.parse(res.stdout);
    const stream = (data.streams ?? []).find((s) => s.codec_type === "video");
    if (!stream?.width || !stream?.height)
      return null;
    return {
      width: stream.width,
      height: stream.height,
      durationSec: Number(data.format?.duration ?? 0),
      hasAudio: (data.streams ?? []).some((s) => s.codec_type === "audio")
    };
  } catch {
    return null;
  }
}
async function probeDuration(path) {
  const res = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    path
  ], { timeoutMs: 1e4 });
  const dur = Number(res.stdout.trim());
  return Number.isFinite(dur) ? dur : 0;
}
async function probeAudio(path) {
  const res = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    path
  ], { timeoutMs: 30000 });
  try {
    const data = JSON.parse(res.stdout);
    return {
      hasAudio: (data.streams ?? []).some((st) => st.codec_type === "audio"),
      durationSec: Number(data.format?.duration ?? 0) || 0
    };
  } catch {
    return { hasAudio: false, durationSec: 0 };
  }
}
async function audioMeanDb(path, durationSec) {
  const dur = durationSec && durationSec > 0 ? durationSec : 0;
  const win = dur > 0 ? Math.min(6, dur) : 6;
  const starts = dur > win ? [dur * 0.25, Math.max(0, dur * 0.75 - win / 2), 0] : [0];
  for (const start of starts) {
    const res = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "info",
      "-ss",
      start.toFixed(2),
      "-t",
      win.toFixed(2),
      "-i",
      path,
      "-vn",
      "-af",
      "volumedetect",
      "-f",
      "null",
      "-"
    ], { timeoutMs: 30000 });
    const m = res.stderr.match(/mean_volume:\s*(-?[\d.]+) dB/);
    if (m && Number(m[1]) > -85)
      return Number(m[1]);
  }
  return null;
}
function friendlyDownloadError(stderr) {
  const s = stderr.toLowerCase();
  if (s.includes("private video") || s.includes("this video is private"))
    return "This video is private, so it cannot be clipped.";
  if (s.includes("sign in") || s.includes("login") || s.includes("age"))
    return "This video needs sign-in or age verification, so it cannot be clipped here.";
  if (s.includes("not available in your country") || s.includes("region"))
    return "This video is region-blocked on the server.";
  if (s.includes("video unavailable") || s.includes("removed") || s.includes("deleted"))
    return "This video is unavailable or was removed.";
  if (s.includes("not currently live") || s.includes("is offline") || s.includes("channel is not live"))
    return "This channel is not live right now. Paste a VOD link from the channel, or try again when the stream is live.";
  if (s.includes("subscribers-only") || s.includes("members-only") || s.includes("subscriber-only") || s.includes("paid content"))
    return "This VOD is for subscribers/members only, so it cannot be clipped here.";
  if (s.includes("is live") || s.includes("live event") || s.includes("premieres"))
    return "This stream is live and its live feed could not be read just now. Retrying automatically...";
  if (s.includes("unable to download") || s.includes("incompleteread") || s.includes("remote end closed") || s.includes("connection reset") || s.includes("read operation timed out") || s.includes("timed out"))
    return "The platform connection dropped while reading this link. Retrying automatically...";
  if (s.includes("429") || s.includes("too many requests") || s.includes("bot"))
    return "The platform is rate-limiting the server right now. Wait a few minutes and tap Retry.";
  const lastLine = stderr.trim().split(`
`).filter(Boolean).pop() ?? "";
  return `Download failed: ${lastLine.slice(0, 220) || "unknown error"}`;
}
function formatForQuality(quality) {
  const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : quality === "preview" ? 240 : 480;
  if (quality === "preview")
    return `bv*[height<=240][vcodec^=avc1]+worstaudio[format_note*=original][ext=m4a]/bv*[height<=240][vcodec^=avc1]+worstaudio[ext=m4a]/bv*[height<=240][vcodec^=avc1]+ba[ext=m4a]/b[height<=240][vcodec^=avc1]/b[height<=360][vcodec^=avc1]/b[height<=360]/worst`;
  return `bv*[height<=${cap}][vcodec^=avc1]+ba[format_note*=original][ext=m4a]/bv*[height<=${cap}][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=${cap}][vcodec^=avc1]+ba/b[height<=${cap}][vcodec^=avc1]/b[height<=${cap}]/bv*[vcodec^=avc1]+ba[format_note*=original]/bv*[vcodec^=avc1]+ba/b[ext=mp4][vcodec^=avc1]/b`;
}
async function fetchLiveManifest(manifestUrl) {
  try {
    const res = await fetch(manifestUrl, { signal: AbortSignal.timeout(20000) });
    if (!res.ok)
      return null;
    const text = await res.text();
    const lines = text.split(`
`).map((l) => l.trim()).filter(Boolean);
    const segUrls = lines.filter((l) => l.startsWith("http"));
    const durs = lines.filter((l) => l.startsWith("#EXTINF:")).map((l) => Number(l.replace("#EXTINF:", "").replace(",", "")));
    const last = segUrls[segUrls.length - 1];
    if (!last)
      return null;
    const m = last.match(/\/sq\/(\d+)\//);
    if (!m)
      return null;
    return {
      edgeSq: Number(m[1]),
      segDur: durs[durs.length - 1] || 5,
      segmentTemplate: last
    };
  } catch {
    return null;
  }
}
function parseJson3(raw) {
  try {
    const data = JSON.parse(raw);
    const cues = [];
    for (const ev of data.events ?? []) {
      const text = (ev.segs ?? []).map((s) => s.utf8 ?? "").join("").replace(/\s+/g, " ").trim();
      if (!text || ev.tStartMs === undefined)
        continue;
      const start = ev.tStartMs / 1000;
      const end = start + Math.max(0.6, (ev.dDurationMs ?? 2000) / 1000);
      cues.push({ start, end, text });
    }
    cues.sort((a, b) => a.start - b.start);
    for (let i = 0;i < cues.length - 1; i++) {
      const next = cues[i + 1];
      if (next.start > cues[i].start && cues[i].end > next.start)
        cues[i].end = next.start;
    }
    return cues.filter((c) => c.end > c.start);
  } catch {
    return [];
  }
}
function parseVtt(raw) {
  const cues = [];
  const blocks = raw.split(/\n\n+/);
  const timeRe = /(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/;
  for (const block of blocks) {
    const m = block.match(timeRe);
    if (!m)
      continue;
    const start = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    const end = Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number(m[8]) / 1000;
    const text = block.split(`
`).filter((line) => !line.includes("-->") && !/^\d+$/.test(line.trim())).join(" ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (text)
      cues.push({ start, end, text });
  }
  const deduped = cues.filter((c, i) => i === 0 || c.text !== cues[i - 1]?.text);
  deduped.sort((a, b) => a.start - b.start);
  for (let i = 0;i < deduped.length - 1; i++) {
    const next = deduped[i + 1];
    if (next.start > deduped[i].start && deduped[i].end > next.start)
      deduped[i].end = next.start;
  }
  return deduped.filter((c) => c.end > c.start);
}
function parseTimedtextXml(raw) {
  const decode = (s) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const cues = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = pRe.exec(raw)) !== null) {
    const t = Number(m[1].match(/\bt="(\d+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(t))
      continue;
    const d = Number(m[1].match(/\bd="(\d+)"/)?.[1] ?? 2000);
    const text = decode(m[2].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (text)
      cues.push({
        start: t / 1000,
        end: t / 1000 + Math.max(0.4, (Number.isFinite(d) ? d : 2000) / 1000),
        text
      });
  }
  if (cues.length === 0) {
    const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    while ((m = textRe.exec(raw)) !== null) {
      const start = Number(m[1].match(/\bstart="([\d.]+)"/)?.[1] ?? NaN);
      if (!Number.isFinite(start))
        continue;
      const dur = Number(m[1].match(/\bdur="([\d.]+)"/)?.[1] ?? 2);
      const text = decode(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
      if (text)
        cues.push({
          start,
          end: start + Math.max(0.4, Number.isFinite(dur) ? dur : 2),
          text
        });
    }
  }
  cues.sort((a, b) => a.start - b.start);
  for (let i = 0;i < cues.length - 1; i++) {
    const next = cues[i + 1];
    if (next.start > cues[i].start && cues[i].end > next.start)
      cues[i].end = next.start;
  }
  return cues.filter((c) => c.end > c.start);
}
function parseAnyCaptions(raw) {
  const head = raw.trimStart();
  if (head.startsWith("{"))
    return parseJson3(raw);
  if (head.startsWith("<"))
    return parseTimedtextXml(raw);
  if (head.startsWith("WEBVTT"))
    return parseVtt(raw);
  return [];
}
function withCaptionFmt(baseUrl, fmt) {
  if (/[?&]fmt=[^&]*/.test(baseUrl))
    return baseUrl.replace(/([?&])fmt=[^&]*/, `$1fmt=${fmt}`);
  return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}fmt=${fmt}`;
}
var FAST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
function youtubeVideoId(url) {
  if (url.startsWith("phone://")) {
    const id = url.slice("phone://".length).split(/[/?#]/)[0] ?? "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1] ?? null;
}
var phoneSegCache = null;
function phoneSegMetas(cacheDir) {
  const dir = join(cacheDir, "phone-segments");
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(dir).mtimeMs;
  } catch {
    return [];
  }
  if (phoneSegCache && phoneSegCache.dir === dir && phoneSegCache.mtimeMs === mtimeMs)
    return phoneSegCache.metas;
  let names = [];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const metas = [];
  for (const name of names) {
    try {
      metas.push(JSON.parse(readFileSync(join(dir, name), "utf8")));
    } catch {}
  }
  phoneSegCache = { dir, mtimeMs, metas };
  return metas;
}
function findPhoneSegment(cacheDir, videoId, startSec, endSec, deviceId) {
  if (!videoId)
    return null;
  const dir = join(cacheDir, "phone-segments");
  const cands = phoneSegMetas(cacheDir).filter((meta) => {
    if (meta.videoId !== videoId)
      return false;
    if (deviceId && meta.deviceId && meta.deviceId !== deviceId)
      return false;
    const segStart = Number(meta.segStartSec);
    const segEnd = Number(meta.segEndSec);
    if (!Number.isFinite(segStart) || !Number.isFinite(segEnd))
      return false;
    if (segStart > startSec + 0.6 || segEnd < endSec - 0.6)
      return false;
    return !!meta.videoFile && !meta.videoFile.includes("/") && !meta.videoFile.includes("..");
  }).sort((a, b) => {
    const sound = (m) => m.audioFile || m.muxed ? 1 : 0;
    return sound(b) - sound(a) || (Number(b.height) || 0) - (Number(a.height) || 0) || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });
  for (const meta of cands) {
    const segStart = Number(meta.segStartSec);
    const segEnd = Number(meta.segEndSec);
    const videoPath = join(dir, meta.videoFile);
    try {
      if (!existsSync(videoPath) || statSync(videoPath).size < 1e4)
        continue;
    } catch {
      continue;
    }
    let audioPath = null;
    if (meta.audioFile && !meta.audioFile.includes("/") && !meta.audioFile.includes("..")) {
      const ap = join(dir, meta.audioFile);
      try {
        if (existsSync(ap) && statSync(ap).size > 1000)
          audioPath = ap;
      } catch {}
    }
    return {
      videoPath,
      audioPath,
      muxed: meta.muxed === true,
      offsetSec: Math.max(0, startSec - segStart),
      audioOffsetSec: Math.max(0, startSec - (Number.isFinite(Number(meta.audioSegStartSec)) ? Number(meta.audioSegStartSec) : segStart)),
      height: Number(meta.height) || 0,
      segStartSec: segStart,
      segEndSec: segEnd
    };
  }
  return null;
}
function hasPhoneSegmentAny(cacheDir, videoId, deviceId) {
  if (!videoId)
    return false;
  const dir = join(cacheDir, "phone-segments");
  return phoneSegMetas(cacheDir).some((meta) => meta.videoId === videoId && (!deviceId || !meta.deviceId || meta.deviceId === deviceId) && !!meta.videoFile && !meta.videoFile.includes("/") && existsSync(join(dir, meta.videoFile)));
}
var phoneCaptionsCache = new Map;
function readPhoneCaptions(cacheDir, videoId, deviceId) {
  if (!videoId)
    return { cues: [], lang: null };
  const dir = join(cacheDir, "phone-captions");
  let dirMtimeMs = -1;
  try {
    dirMtimeMs = statSync(dir).mtimeMs;
  } catch {
    return { cues: [], lang: null };
  }
  const cacheKey = `${dir}|${videoId}|${deviceId ?? ""}`;
  const hit = phoneCaptionsCache.get(cacheKey);
  if (hit && hit.dirMtimeMs === dirMtimeMs)
    return hit.result;
  const result = readPhoneCaptionsUncached(cacheDir, videoId, deviceId);
  if (phoneCaptionsCache.size > 64)
    phoneCaptionsCache.clear();
  phoneCaptionsCache.set(cacheKey, { dirMtimeMs, result });
  return result;
}
function readPhoneCaptionsUncached(cacheDir, videoId, deviceId) {
  const dir = join(cacheDir, "phone-captions");
  let names = [];
  try {
    names = readdirSync(dir).filter((n) => {
      if (deviceId)
        return n === `${videoId}.${deviceId}.json` || n === `${videoId}.${deviceId}.json3`;
      return n !== `${videoId}.meta.json` && (n === `${videoId}.json` || n === `${videoId}.json3` || n === `${videoId}.xml` || n === `${videoId}.vtt` || n.startsWith(`${videoId}.`) && /\.(json|json3|xml|vtt)$/.test(n));
    });
  } catch {
    return { cues: [], lang: null };
  }
  names.sort((a, b) => {
    const rank = (n) => n === `${videoId}.json` ? 0 : n === `${videoId}.json3` ? 1 : 2;
    return rank(a) - rank(b);
  });
  for (const name of names) {
    try {
      const raw = readFileSync(join(dir, name), "utf8");
      if (!raw.trim())
        continue;
      let cues = parseAnyCaptions(raw);
      if (cues.length === 0 && raw.trimStart().startsWith("{")) {
        const data = JSON.parse(raw);
        const inner = data.json3 ?? data.data ?? data.captions;
        if (inner && Array.isArray(inner.events))
          cues = parseJson3(JSON.stringify(inner));
        const cueList = data.cues ?? data.lines;
        if (cues.length === 0 && Array.isArray(cueList)) {
          cues = cueList.filter((c) => typeof c?.text === "string" && c.text.trim() && typeof c.start === "number" && typeof c.end === "number" && c.end > c.start).map((c) => ({
            start: Math.max(0, c.start),
            end: c.end,
            text: c.text.replace(/\s+/g, " ").trim()
          })).sort((a, b) => a.start - b.start);
          for (let i = 0;i < cues.length - 1; i++) {
            const next = cues[i + 1];
            if (next.start > cues[i].start && cues[i].end > next.start)
              cues[i].end = next.start;
          }
          cues = cues.filter((c) => c.end > c.start);
        }
        const lang = typeof data.lang === "string" ? data.lang : typeof data.languageCode === "string" ? data.languageCode : null;
        if (cues.length > 0)
          return { cues: cues.slice(0, 12000), lang: lang ?? "phone" };
        continue;
      }
      const langSuffix = name.slice(videoId.length + 1).replace(/\.(json|json3|xml|vtt)$/, "");
      let metaLang = null;
      try {
        const meta = JSON.parse(readFileSync(join(dir, deviceId ? `${videoId}.${deviceId}.meta.json` : `${videoId}.meta.json`), "utf8"));
        if (typeof meta.lang === "string" && meta.lang)
          metaLang = meta.lang;
      } catch {}
      if (cues.length === 0)
        continue;
      return {
        cues: cues.slice(0, 12000),
        lang: metaLang ?? (langSuffix && langSuffix !== "json" ? langSuffix : "phone")
      };
    } catch {}
  }
  return { cues: [], lang: null };
}
async function fetchTextCapped(url, timeoutMs, headers = {}) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": FAST_UA, "accept-language": "en-IN,en;q=0.9", ...headers }
    });
    if (!res.ok)
      return null;
    return await res.text();
  } catch {
    return null;
  }
}
async function fetchBytesCapped(url, timeoutMs) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": FAST_UA, referer: "https://www.youtube.com/" }
    });
    if (!res.ok)
      return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}
function jsonUnescape(s) {
  try {
    return JSON.parse(`"${s}"`);
  } catch {
    return s;
  }
}
var watchInfoCache = new Map;
async function fastWatchInfo(url, timeoutMs = 6000) {
  const vid = youtubeVideoId(url);
  if (!vid)
    return null;
  const cached = watchInfoCache.get(vid);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000)
    return cached.info;
  const [html, oeRaw] = await Promise.all([
    fetchTextCapped(`https://www.youtube.com/watch?v=${vid}&hl=en`, timeoutMs),
    fetchTextCapped(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`, Math.min(timeoutMs, 4000))
  ]);
  let oe = null;
  try {
    if (oeRaw)
      oe = JSON.parse(oeRaw);
  } catch {
    oe = null;
  }
  if (!html && !oe)
    return null;
  const h = html ?? "";
  const titleM = h.match(/"videoDetails":\{"videoId":"[^"]+","title":"((?:[^"\\]|\\.)*)","lengthSeconds":"(\d+)"/);
  const authorM = h.match(/"author":"((?:[^"\\]|\\.)*)","isCrawlable"/);
  const durationSec = titleM ? Number(titleM[2]) : (() => {
    const m = h.match(/"lengthSeconds":"(\d+)"/);
    return m ? Number(m[1]) : null;
  })();
  const isLive = /"isLiveContent":true/.test(h) && (/"isLive":true/.test(h) || /"liveBroadcastDetails":\{"isLiveNow":true/.test(h));
  const viewersM = h.match(/"concurrentViewers":"(\d+)"/);
  const heatmap = [];
  for (const m of h.matchAll(/\{"startMillis":"(\d+)","durationMillis":"(\d+)","intensityScoreNormalized":([\d.]+)\}/g)) {
    heatmap.push({
      start: Number(m[1]) / 1000,
      end: (Number(m[1]) + Number(m[2])) / 1000,
      value: Number(m[3])
    });
    if (heatmap.length >= 120)
      break;
  }
  let captionTracks = [];
  const capM = h.match(/"captionTracks":(\[.*?\])\s*,\s*"audioTracks"/s);
  if (capM) {
    try {
      captionTracks = JSON.parse(capM[1]);
    } catch {
      captionTracks = [];
    }
  }
  const specM = h.match(/"playerStoryboardSpecRenderer":\{"spec":"([^"]+)"/);
  const info = {
    id: vid,
    title: titleM ? jsonUnescape(titleM[1]) : oe?.title ?? null,
    uploader: authorM ? jsonUnescape(authorM[1]) : oe?.author_name ?? null,
    durationSec: durationSec && durationSec > 0 ? durationSec : null,
    isLive,
    viewers: viewersM ? Number(viewersM[1]) : null,
    thumbnailUrl: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
    heatmap,
    captionTracks,
    storyboardSpec: specM ? specM[1] : null
  };
  if (info.title || info.durationSec)
    watchInfoCache.set(vid, { at: Date.now(), info });
  return info;
}
async function storyboardFrame(url, atSec, cacheDir, targetW, preferLevel = 3) {
  const info = await fastWatchInfo(url, 6000);
  const vid = youtubeVideoId(url);
  if (!vid)
    return null;
  const spec = info?.storyboardSpec;
  if (spec) {
    try {
      const parts = spec.split("|");
      const base = parts[0];
      const levels = parts.slice(1).map((l) => l.split("#"));
      const levelIdx = Math.min(preferLevel, levels.length - 1);
      const f = levels[levelIdx];
      const tileW = Number(f[0]);
      const tileH = Number(f[1]);
      const cols = Number(f[3]);
      const rows = Number(f[4]);
      const intervalMs = Number(f[5]) || 1e4;
      const name = f[6] ?? "default";
      const sigh = f[7] ?? "";
      const frameIdx = Math.max(0, Math.floor(atSec * 1000 / intervalMs));
      const perSheet = cols * rows;
      const sheet = Math.floor(frameIdx / perSheet);
      const within = frameIdx % perSheet;
      const sheetName = name.includes("$M") ? name.replace("$M", String(sheet)) : String(sheet);
      let sheetUrl = base.replace("$L", String(levelIdx)).replace("$N", sheetName);
      if (sigh)
        sheetUrl += `&sigh=${sigh}`;
      const sheetBytes = await fetchBytesCapped(sheetUrl, 6000);
      if (sheetBytes && sheetBytes.length > 3000) {
        mkdirSync(cacheDir, { recursive: true });
        const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const sheetPath = join(cacheDir, `sb-sheet-${stamp}.jpg`);
        const outPath = join(cacheDir, `sb-frame-${stamp}.jpg`);
        writeFileSync(sheetPath, sheetBytes);
        const x = within % cols * tileW;
        const y = Math.floor(within / cols) * tileH;
        const fr = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-i",
          sheetPath,
          "-vf",
          `crop=${tileW}:${tileH}:${x}:${y},scale=${targetW}:-2:flags=lanczos`,
          "-frames:v",
          "1",
          "-q:v",
          "3",
          "-y",
          outPath
        ], { timeoutMs: 1e4 });
        if (fr.code === 0 && existsSync(outPath)) {
          const bytes = readFileSync(outPath);
          if (bytes.length > 2000)
            return bytes;
        }
      }
    } catch {}
  }
  for (const name of ["maxresdefault.jpg", "hqdefault.jpg", "mqdefault.jpg"]) {
    const bytes = await fetchBytesCapped(`https://i.ytimg.com/vi/${vid}/${name}`, 5000);
    if (bytes && bytes.length > 3000)
      return bytes;
  }
  return null;
}
async function cuesFromWatchInfo(info, langPref = "auto") {
  if (!info || info.captionTracks.length === 0)
    return { cues: [], lang: null };
  const pref = langPref === "english" ? ["en", "hi"] : ["hi", "en"];
  const score = (t) => {
    const langIdx = pref.indexOf((t.languageCode ?? "").split("-")[0]);
    const langScore = langIdx < 0 ? 9 : langIdx * 2;
    const asrBonus = t.kind === "asr" ? 0 : 1;
    return langPref === "auto" ? asrBonus * 10 + langScore : langScore + asrBonus;
  };
  const ordered = [...info.captionTracks].sort((a, b) => score(a) - score(b));
  for (const track of ordered.slice(0, 2)) {
    if (!track.baseUrl)
      continue;
    const raw = await fetchTextCapped(withCaptionFmt(track.baseUrl, "json3"), 3000, {
      referer: "https://www.youtube.com/"
    });
    if (!raw || !raw.trim())
      continue;
    const cues = parseAnyCaptions(raw).filter((c) => c.text.trim() && c.end > c.start);
    if (cues.length > 0)
      return { cues: cues.slice(0, 12000), lang: track.languageCode ?? null };
  }
  return { cues: [], lang: null };
}
function parseViewers(text) {
  const m = text.replace(/,/g, "").match(/([\d.]+)\s*([KMB])?/i);
  if (!m)
    return null;
  const mult = m[2]?.toUpperCase() === "K" ? 1000 : m[2]?.toUpperCase() === "M" ? 1e6 : m[2]?.toUpperCase() === "B" ? 1e9 : 1;
  const n = Math.round(Number(m[1]) * mult);
  return Number.isFinite(n) && n > 0 ? n : null;
}
async function searchLiveStreams(item) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(item.q)}&sp=EgJAAQ%253D%253D&hl=en&gl=IN`;
  const html = await fetchTextCapped(url, 9000);
  if (!html)
    return [];
  const rows = [];
  const chunks = html.split('"videoRenderer":{').slice(1);
  for (const chunk of chunks) {
    if (!chunk.includes("BADGE_STYLE_TYPE_LIVE_NOW"))
      continue;
    const id = chunk.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1];
    if (!id)
      continue;
    const titleRaw = chunk.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
    const ownerRaw = chunk.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ?? chunk.match(/"longBylineText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
    const title = titleRaw ? jsonUnescape(titleRaw) : "Live stream";
    const streamer = ownerRaw ? jsonUnescape(ownerRaw) : "YouTube";
    if (!item.must.test(`${title} ${streamer}`))
      continue;
    const viewRaw = chunk.match(/"viewCountText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ?? chunk.match(/"viewCountText":\{"simpleText":"((?:[^"\\]|\\.)*)"/)?.[1] ?? "";
    rows.push({
      platform: "youtube",
      title: title.slice(0, 300),
      streamer: streamer.slice(0, 120),
      category: item.category,
      kind: item.kind,
      language: item.language,
      viewers: parseViewers(jsonUnescape(viewRaw)),
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      startedAtSec: null
    });
    if (rows.length >= 8)
      break;
  }
  return rows;
}
var liveCatalogMemCache = null;
async function nonYtInfo(ytdlp, cacheDir, url, quality) {
  const attempt = () => run(ytdlp[0], [
    ...ytdlp.slice(1),
    "--no-playlist",
    "--skip-download",
    "--socket-timeout",
    "8",
    "--no-warnings",
    "--print",
    "%(.{id,title,duration,is_live,live_status,channel,uploader,thumbnail,concurrent_view_count,release_timestamp,timestamp,formats})j",
    url
  ], { timeoutMs: 20000, env: ytdlpEnv(cacheDir) });
  let res = await attempt();
  if (res.code !== 0)
    res = await attempt();
  if (res.code !== 0)
    return {
      info: null,
      error: friendlyDownloadError(res.stderr),
      streamUrls: [],
      dataUrls: [],
      previewUrls: []
    };
  try {
    const line = res.stdout.trim().split(`
`).filter(Boolean).pop() ?? "{}";
    const info = JSON.parse(line);
    const formats = Array.isArray(info.formats) ? info.formats : [];
    const pick = (cap) => {
      const usable = formats.filter((f) => typeof f.url === "string" && f.url.startsWith("http") && typeof f.height === "number" && f.height > 0 && f.vcodec !== "none");
      const capped = usable.filter((f) => f.height <= cap).sort((a, b) => b.height - a.height);
      const chosen = capped.find((f) => (f.vcodec ?? "").startsWith("avc1")) ?? capped[0] ?? usable.sort((a, b) => a.height - b.height)[0];
      return chosen?.url ? [chosen.url] : [];
    };
    const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : 480;
    return {
      info,
      error: "",
      streamUrls: pick(cap),
      dataUrls: pick(480),
      previewUrls: pick(240)
    };
  } catch {
    return {
      info: null,
      error: "The platform returned unreadable video details. Retrying...",
      streamUrls: [],
      dataUrls: [],
      previewUrls: []
    };
  }
}
async function resolveStreamUrls(ytdlp, cacheDir, url, quality, isLive) {
  const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : quality === "preview" ? 240 : 480;
  const selector = isLive ? `b[vcodec^=avc1][height<=${cap + 60}]/b[height<=${cap + 60}]/b` : formatForQuality(quality);
  const clientAttempts = isYouTubeUrl(url) ? process.env.CLIPKARO_HOSTED ? [
    ["--extractor-args", "youtube:player_client=tv_embedded"],
    ["--extractor-args", "youtube:player_client=mweb"]
  ] : [["--extractor-args", "youtube:player_client=tv_embedded"], []] : [[]];
  const results = await Promise.all(clientAttempts.map((extra) => run(ytdlp[0], [
    ...ytdlp.slice(1),
    "--no-playlist",
    "--skip-download",
    "--socket-timeout",
    "5",
    "--no-warnings",
    ...extra,
    "-f",
    selector,
    "-g",
    url
  ], {
    timeoutMs: isYouTubeUrl(url) ? 6000 : 15000,
    env: ytdlpEnv(cacheDir)
  })));
  for (const res of results) {
    if (res.code === 0) {
      const urls = res.stdout.trim().split(`
`).filter(Boolean).slice(0, 2);
      if (urls.length > 0)
        return urls;
    }
  }
  if (!isYouTubeUrl(url)) {
    const retry = await run(ytdlp[0], [
      ...ytdlp.slice(1),
      "--no-playlist",
      "--skip-download",
      "--socket-timeout",
      "8",
      "--no-warnings",
      "-f",
      selector,
      "-g",
      url
    ], { timeoutMs: 15000, env: ytdlpEnv(cacheDir) });
    if (retry.code === 0) {
      const urls = retry.stdout.trim().split(`
`).filter(Boolean).slice(0, 2);
      if (urls.length > 0)
        return urls;
    }
  }
  return [];
}
async function slimSubs(ytdlp, cacheDir, url) {
  const attempt = (extra) => run(ytdlp[0], [
    ...ytdlp.slice(1),
    "--no-playlist",
    "--skip-download",
    "--socket-timeout",
    "5",
    "--no-warnings",
    ...extra,
    "--print",
    "%(.{subtitles,automatic_captions})j",
    url
  ], { timeoutMs: 5000, env: ytdlpEnv(cacheDir) });
  const attempts = [attempt([])];
  if (process.env.CLIPKARO_HOSTED && isYouTubeUrl(url))
    attempts.push(attempt(["--extractor-args", "youtube:player_client=mweb"]));
  const results = await Promise.all(attempts);
  const res = results.find((r) => r.code === 0);
  if (!res)
    return {};
  try {
    const line = res.stdout.trim().split(`
`).filter(Boolean).pop() ?? "{}";
    return JSON.parse(line);
  } catch {
    return {};
  }
}
function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms))
  ]);
}
async function fetchCues(info, langPref = "auto") {
  const subs = info.subtitles ?? {};
  const auto = info.automatic_captions ?? {};
  const preferred = langPref === "english" ? ["en-orig", "en", "en-IN", "en-US", "en-GB", "hi-orig", "hi", "hi-IN"] : langPref === "hindi" ? ["hi-orig", "hi", "hi-IN", "en-orig", "en", "en-IN"] : langPref === "hinglish" ? ["hi-orig", "hi", "hi-IN", "en-orig", "en", "en-IN"] : ["hi-orig", "en-orig", "hi", "en", "hi-IN", "en-IN", "en-US", "en-GB"];
  const candidates = [];
  const seen = new Set;
  for (const table of [subs, auto]) {
    const langs = Object.keys(table);
    const ordered = [
      ...preferred.filter((l) => langs.includes(l)),
      ...langs.filter((l) => l.endsWith("-orig") && !preferred.includes(l))
    ];
    for (const lang of ordered) {
      const formats = table[lang] ?? [];
      for (const ext of ["json3", "vtt"]) {
        const f = formats.find((x) => x.ext === ext && x.url);
        if (f?.url && !seen.has(f.url)) {
          seen.add(f.url);
          candidates.push({ lang, url: f.url, ext });
        }
      }
    }
  }
  for (const cand of candidates.slice(0, 4)) {
    try {
      const res = await fetch(cand.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Referer: "https://www.youtube.com/"
        },
        signal: AbortSignal.timeout(3000)
      });
      if (!res.ok)
        continue;
      const raw = await res.text();
      if (!raw.trim())
        continue;
      const cues = parseAnyCaptions(raw).filter((c) => c.text.trim().length > 0 && c.end > c.start);
      if (cues.length > 0)
        return { cues: cues.slice(0, 12000), lang: cand.lang };
    } catch {}
  }
  return { cues: [], lang: null };
}
function parseLayoutSettings(raw) {
  const base = {
    split: 0.5,
    swap: false,
    main: { x: 0.5, y: 0.5, zoom: 1 },
    face: { x: 0.85, y: 0.2, zoom: 1 },
    gameBox: { x: 0.02, y: 0.02, w: 0.72, h: 0.96 },
    camBox: { x: 0.775, y: 0.06, w: 0.21, h: 0.3 },
    pipCorner: "tr",
    pipSize: 0.34,
    pipX: 0.97,
    pipY: 0.03,
    hookPos: "top",
    captionPos: "bottom",
    camShape: "box",
    borderPx: 6,
    borderColor: "#2f7cff",
    textBar: ""
  };
  try {
    const data = JSON.parse(raw);
    return {
      ...base,
      ...data,
      main: { ...base.main, ...data.main ?? {} },
      face: { ...base.face, ...data.face ?? {} },
      gameBox: { ...base.gameBox, ...data.gameBox ?? {} },
      camBox: { ...base.camBox, ...data.camBox ?? {} }
    };
  } catch {
    return base;
  }
}
var CAPTION_DEFAULTS = {
  "bold-yellow": { fontSize: 68, color: "#FFFFFF", highlight: "#FFE600", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  karaoke: { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 5 },
  "minimal-white": { fontSize: 46, color: "#FFFFFF", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 7 },
  "neon-gaming": { fontSize: 66, color: "#2dd4bf", highlight: "#60a5fa", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  hindi: { fontSize: 60, color: "#FFFFFF", highlight: "#FFD54F", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 5 },
  boxed: { fontSize: 50, color: "#FFFFFF", highlight: "#FFE600", bg: true, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 6 },
  "violet-pop": { fontSize: 68, color: "#FFFFFF", highlight: "#2f7cff", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "beast-pop": { fontSize: 76, color: "#FFFFFF", highlight: "#FF3B30", bg: false, position: "middle", customY: 0.5, font: "bold", wordsPerLine: 3 },
  "box-pop": { fontSize: 58, color: "#071426", highlight: "#2f7cff", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "neon-pop": { fontSize: 64, color: "#2dd4bf", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "comic-pop": { fontSize: 62, color: "#FFE600", highlight: "#60a5fa", bg: false, position: "bottom", customY: 0.78, font: "marker", wordsPerLine: 4 },
  "pixel-pop": { fontSize: 52, color: "#2dd4bf", highlight: "#FFFFFF", bg: true, position: "bottom", customY: 0.8, font: "mono", wordsPerLine: 5 },
  glitch: { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "middle", customY: 0.55, font: "mono", wordsPerLine: 4 },
  "fire-pop": { fontSize: 68, color: "#FFD54F", highlight: "#FF5C39", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "ice-pop": { fontSize: 64, color: "#DFF6FF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "clean", wordsPerLine: 4 },
  typewriter: { fontSize: 50, color: "#FFFFFF", highlight: "#2dd4bf", bg: true, position: "bottom", customY: 0.82, font: "mono", wordsPerLine: 6 },
  bubble: { fontSize: 60, color: "#FFFFFF", highlight: "#60a5fa", bg: true, position: "bottom", customY: 0.78, font: "rounded", wordsPerLine: 4 },
  outline: { fontSize: 70, color: "#FFFFFF", highlight: "#2f7cff", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "shadow-3d": { fontSize: 68, color: "#FFFFFF", highlight: "#FFD54F", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "clean-pop": { fontSize: 54, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 6 },
  "meme-pop": { fontSize: 72, color: "#FFFFFF", highlight: "#FFFFFF", bg: false, position: "top", customY: 0.12, font: "bold", wordsPerLine: 5 },
  "royal-gold": { fontSize: 66, color: "#FFD54F", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "serif", wordsPerLine: 4 },
  "mint-fresh": { fontSize: 60, color: "#6EE7B7", highlight: "#FFFFFF", bg: true, position: "bottom", customY: 0.78, font: "carlito", wordsPerLine: 4 },
  "sunset-pop": { fontSize: 68, color: "#FF9F43", highlight: "#FF5C8A", bg: false, position: "bottom", customY: 0.78, font: "baloo", wordsPerLine: 3 },
  "sky-bold": { fontSize: 66, color: "#7DD3FC", highlight: "#FFE600", bg: false, position: "middle", customY: 0.55, font: "grotesk", wordsPerLine: 3 },
  "pink-pop": { fontSize: 66, color: "#FF7EB6", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "rounded", wordsPerLine: 4 },
  "script-pop": { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "script", wordsPerLine: 4 }
};
function parseCaptionSettings(raw, template) {
  const base = {
    ...CAPTION_DEFAULTS[template] ?? CAPTION_DEFAULTS["bold-yellow"],
    customX: 0.5,
    stroke: "#000000",
    strokePct: 22,
    entrance: "none",
    capitals: "auto"
  };
  try {
    return { ...base, ...JSON.parse(raw) };
  } catch {
    return base;
  }
}
var even = (n) => Math.max(2, Math.round(n / 2) * 2);
var clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
function cropScale(srcW, srcH, targetW, targetH, region) {
  const aspect = targetW / targetH;
  let cropW = srcW;
  let cropH = srcW / aspect;
  if (cropH > srcH) {
    cropH = srcH;
    cropW = srcH * aspect;
  }
  const zoom = clamp(region.zoom || 1, 1, 3);
  cropW = even(cropW / zoom);
  cropH = even(cropH / zoom);
  const cx = clamp(region.x, 0, 1) * srcW;
  const cy = clamp(region.y, 0, 1) * srcH;
  const x = Math.round(clamp(cx - cropW / 2, 0, Math.max(0, srcW - cropW)));
  const y = Math.round(clamp(cy - cropH / 2, 0, Math.max(0, srcH - cropH)));
  return `crop=${cropW}:${cropH}:${x}:${y},scale=${targetW}:${targetH}:flags=fast_bilinear,setsar=1`;
}
function cropBox(srcW, srcH, targetW, targetH, box) {
  const bw = clamp(box.w, 0.08, 1);
  const bh = clamp(box.h, 0.08, 1);
  const bx = clamp(box.x, 0, 1 - bw);
  const by = clamp(box.y, 0, 1 - bh);
  let cropW = Math.round(bw * srcW);
  let cropH = Math.round(bh * srcH);
  const aspect = targetW / targetH;
  if (cropW / cropH > aspect)
    cropW = Math.round(cropH * aspect);
  else
    cropH = Math.round(cropW / aspect);
  cropW = even(Math.min(cropW, srcW));
  cropH = even(Math.min(cropH, srcH));
  const boxLeft = bx * srcW;
  const boxTop = by * srcH;
  const boxRight = boxLeft + bw * srcW;
  const boxBottom = boxTop + bh * srcH;
  let x;
  if (bx <= 0.02 && bx + bw < 0.98)
    x = boxRight - cropW;
  else if (bx + bw >= 0.98 && bx > 0.02)
    x = boxLeft;
  else
    x = (boxLeft + boxRight) / 2 - cropW / 2;
  let y;
  if (by <= 0.02 && by + bh < 0.98)
    y = boxTop + (boxBottom - boxTop - cropH) * 0.25;
  else if (by + bh >= 0.98 && by > 0.02)
    y = boxBottom - cropH;
  else
    y = (boxTop + boxBottom) / 2 - cropH / 2;
  x = Math.round(clamp(x, 0, Math.max(0, srcW - cropW)));
  y = Math.round(clamp(y, 0, Math.max(0, srcH - cropH)));
  return `crop=${cropW}:${cropH}:${x}:${y},scale=${targetW}:${targetH}:flags=fast_bilinear,setsar=1`;
}
function fitWidth(srcW, srcH, targetW) {
  return even(targetW * srcH / srcW);
}
function buildLayoutFilter(layout, s, srcW, srcH, W, H) {
  const split = clamp(s.split || 0.6, 0.3, 0.8);
  const topH = even(H * split);
  const botH = H - topH;
  const stack = (top, bot) => `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${bot}[bot];[top][bot]vstack=inputs=2`;
  const solid = (w, h, color) => `scale=2:2:flags=fast_bilinear,drawbox=x=0:y=0:w=2:h=2:color=${color}:t=fill,pad=${w}:${h}:0:0:color=${color},setsar=1`;
  const fitFg = (fh) => `scale=${W}:${fh}:flags=fast_bilinear,setsar=1`;
  const bw4 = even(W / 4);
  const bh4 = even(H / 4);
  const blurBg = `split=2[bg][fg];[bg]scale=${bw4}:${bh4}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=${bw4}:${bh4},boxblur=6:2,scale=${W}:${H}:flags=fast_bilinear,setsar=1[bgb]`;
  const gameTop = cropBox(srcW, srcH, W, topH, s.gameBox);
  const gameBot = cropBox(srcW, srcH, W, botH, s.gameBox);
  const camTop = cropBox(srcW, srcH, W, topH, s.camBox);
  const camBot = cropBox(srcW, srcH, W, botH, s.camBox);
  const gameFull = cropBox(srcW, srcH, W, H, s.gameBox);
  const camFull = cropBox(srcW, srcH, W, H, s.camBox);
  const borderHex = `0x${(s.borderColor || "#2f7cff").replace("#", "")}`;
  const borderW = Math.round(clamp(s.borderPx ?? 6, 0, 24) * (W / 1080));
  const pipOverlay = (base, pipW, pipH, circle) => {
    const margin = Math.round(W * 0.035);
    const x = Math.round(clamp(s.pipX, 0, 1) * (W - pipW - margin * 2)) + margin;
    const y = Math.round(clamp(s.pipY, 0, 1) * (H - pipH - margin * 2)) + margin;
    const pip = cropBox(srcW, srcH, pipW, pipH, s.camBox);
    const shape = circle ? "circle" : s.camShape;
    const mask = shape === "circle" ? `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(pow(X-W/2,2)+pow(Y-H/2,2),pow(min(W,H)/2,2)),255,0)'` : shape === "round" ? `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(abs(X-W/2),W/2-${Math.round(pipW * 0.14)})+lt(abs(Y-H/2),H/2-${Math.round(pipW * 0.14)})+lte(pow(max(0,abs(X-W/2)-(W/2-${Math.round(pipW * 0.14)})),2)+pow(max(0,abs(Y-H/2)-(H/2-${Math.round(pipW * 0.14)})),2),pow(${Math.round(pipW * 0.14)},2)),255,0)'${borderW > 0 ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}` : ""}` : borderW > 0 ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}` : "";
    return `[0:v]fps=30,split=2[a][b];[a]${base}[base];[b]${pip}${mask}[pip];[base][pip]overlay=${x}:${y}`;
  };
  switch (layout) {
    case "split":
    case "gaming_pro":
      return s.swap ? stack(camTop, gameBot) : stack(gameTop, camBot);
    case "cam_top":
    case "gaming":
      return s.swap ? stack(gameTop, camBot) : stack(camTop, gameBot);
    case "big_cam": {
      const t = even(H * 0.65);
      return stack(cropBox(srcW, srcH, W, t, s.swap ? s.gameBox : s.camBox), cropBox(srcW, srcH, W, H - t, s.swap ? s.camBox : s.gameBox));
    }
    case "reaction_split":
      return s.swap ? stack(camTop, gameBot) : stack(gameTop, camBot);
    case "game_only":
      return `[0:v]fps=30,${gameFull}`;
    case "full_cam": {
      const pipW = even(W * clamp(s.pipSize || 0.34, 0.2, 0.55));
      const pipH = even(pipW * 0.62);
      const margin = Math.round(W * 0.035);
      const pip = cropBox(srcW, srcH, pipW, pipH, s.gameBox);
      return `[0:v]fps=30,split=2[a][b];[a]${camFull}[base];[b]${pip}${borderW > 0 ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}` : ""}[pip];[base][pip]overlay=${margin}:H-h-${Math.round(H * 0.14)}`;
    }
    case "circle_cam": {
      const d = even(W * clamp(s.pipSize || 0.36, 0.22, 0.55));
      return pipOverlay(gameFull, d, d, true);
    }
    case "cam_box":
    case "free_cam":
    case "gaming_pip": {
      const pipW = even(W * clamp(s.pipSize || 0.34, 0.2, 0.55));
      return pipOverlay(gameFull, pipW, even(pipW * 0.75), false);
    }
    case "side_cam": {
      const gw = even(W * 0.68);
      const cw = W - gw;
      const g = cropBox(srcW, srcH, gw, H, s.gameBox);
      const c = cropBox(srcW, srcH, cw, H, s.camBox);
      return s.swap ? `[0:v]fps=30,split=2[a][b];[a]${cropBox(srcW, srcH, cw, H, s.camBox)}[l];[b]${cropBox(srcW, srcH, gw, H, s.gameBox)}[r];[l][r]hstack=inputs=2` : `[0:v]fps=30,split=2[a][b];[a]${g}[l];[b]${c}[r];[l][r]hstack=inputs=2`;
    }
    case "triple": {
      const t1 = even(H / 3);
      const t2 = even(H / 3);
      const t3 = H - t1 - t2;
      return `[0:v]fps=30,split=3[a][b][c];[a]${cropBox(srcW, srcH, W, t1, s.camBox)}[t];[b]${cropBox(srcW, srcH, W, t2, s.gameBox)}[m];[c]${cropScale(srcW, srcH, W, t3, { ...s.main, zoom: 1.6 })}[bot];[t][m][bot]vstack=inputs=3`;
    }
    case "two_cams": {
      const t = even(H * split);
      const bh = H - t;
      const hw = even(W / 2);
      const cam2 = { ...s.camBox, x: clamp(1 - s.camBox.x - s.camBox.w, 0, 1) };
      return `[0:v]fps=30,split=3[a][b][c];[a]${cropBox(srcW, srcH, W, t, s.gameBox)}[top];[b]${cropBox(srcW, srcH, hw, bh, s.camBox)}[bl];[c]${cropBox(srcW, srcH, W - hw, bh, cam2)}[br];[bl][br]hstack=inputs=2[bot];[top][bot]vstack=inputs=2`;
    }
    case "whole": {
      const fh = fitWidth(srcW, srcH, W);
      const barY = Math.round((H - fh) / 2);
      return `[0:v]fps=30,split=2[bg][fg];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${barY}`;
    }
    case "cam_game": {
      const fh = fitWidth(srcW, srcH, W);
      const camH = even(H * 0.34);
      const y = camH + Math.round((H - camH - fh) / 2);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[cm]${cropBox(srcW, srcH, W, camH, s.camBox)}[cams];[bgb][fgs]overlay=0:${y}[mid];[mid][cams]overlay=0:0`;
    }
    case "blur_cam": {
      const fh = fitWidth(srcW, srcH, W);
      const camH = even(H * 0.3);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]scale=${bw4}:${bh4}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=${bw4}:${bh4},boxblur=6:2,scale=${W}:${H}:flags=fast_bilinear,setsar=1[bgb];[fg]${fitFg(fh)}[fgs];[cm]${cropBox(srcW, srcH, W, camH, s.camBox)}[cams];[bgb][cams]overlay=0:${Math.round(H * 0.06)}[mid];[mid][fgs]overlay=0:${Math.round(H * 0.42)}`;
    }
    case "polaroid": {
      const cardW = even(W * 0.86);
      const imgH = even(cardW * 0.82);
      const cardH = imgH + even(H * 0.13);
      const x = Math.round((W - cardW) / 2);
      const y = Math.round(H * 0.1);
      const pad = Math.round(W * 0.035);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]${solid(W, H, "0x0A1C33")},drawbox=x=${x}:y=${y}:w=${cardW}:h=${cardH}:color=0xFFFFFF:t=fill[bgb];[fg]${cropBox(srcW, srcH, cardW - pad * 2, imgH, s.gameBox)}[fgs];[cm]${cropBox(srcW, srcH, even(W * 0.3), even(W * 0.22), s.camBox)},drawbox=x=0:y=0:w=iw:h=ih:color=0x60A5FA:t=5[cams];[bgb][fgs]overlay=${x + pad}:${y + pad}[mid];[mid][cams]overlay=W-w-${Math.round(W * 0.06)}:H-h-${Math.round(H * 0.16)}`;
    }
    case "square": {
      const t = Math.min(W, even(H * split));
      const hasBar = (s.textBar ?? "").trim().length > 0;
      const divider = hasBar ? even(H * 0.07) : 8;
      return `[0:v]fps=30,split=3[a][b][bg];[a]${cropBox(srcW, srcH, W, t, s.gameBox)}[top];[b]${cropBox(srcW, srcH, W, H - t - divider, s.camBox)}[bot];[bg]${solid(W, divider, hasBar ? "0x071426" : "0xFFFFFF")}[div];[top][div][bot]vstack=inputs=3`;
    }
    case "podcast_split": {
      const left = { ...s.main, x: s.main.x === 0.5 ? 0.25 : s.main.x };
      const right = { ...s.face, x: s.face.x === 0.16 ? 0.75 : s.face.x, y: 0.5 };
      const top = cropScale(srcW, srcH, W, even(H / 2), s.swap ? right : left);
      const bot = cropScale(srcW, srcH, W, H - even(H / 2), s.swap ? left : right);
      return stack(top, bot);
    }
    case "blur": {
      const fh = fitWidth(srcW, srcH, W);
      return `[0:v]fps=30,${blurBg};[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:(H-h)/2`;
    }
    case "minimal_fit": {
      const fh = fitWidth(srcW, srcH, W);
      const barY = Math.round((H - fh) / 2);
      return `[0:v]fps=30,split=2[bg][fg];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${barY},drawbox=x=0:y=${barY - 6}:w=${W}:h=6:color=0x2F7CFF:t=fill,drawbox=x=0:y=${barY + fh}:w=${W}:h=6:color=0x2F7CFF:t=fill`;
    }
    case "hook_banner": {
      const fh = fitWidth(srcW, srcH, W);
      const bandH = even(H * 0.2);
      const y = bandH + Math.round((H - bandH - fh) / 2);
      return `[0:v]fps=30,${blurBg};[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${y},drawbox=x=0:y=0:w=${W}:h=${bandH}:color=0x2F7CFF:t=fill`;
    }
    case "caption_focus": {
      const top = cropScale(srcW, srcH, W, even(H * 0.6), s.main);
      return `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${solid(W, H - even(H * 0.6), "0x071426")}[bot];[top][bot]vstack=inputs=2`;
    }
    case "podcast_solo": {
      const top = cropScale(srcW, srcH, W, even(H * 0.55), s.main);
      return `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${solid(W, H - even(H * 0.55), "0x0A1C33")}[bot];[top][bot]vstack=inputs=2`;
    }
    case "full_zoom": {
      const zoomed = { ...s.main, zoom: Math.max(1.55, s.main.zoom || 1) };
      return `[0:v]fps=30,${cropScale(srcW, srcH, W, H, zoomed)}`;
    }
    case "face":
    default:
      return `[0:v]fps=30,${cropScale(srcW, srcH, W, H, s.main)}`;
  }
}
function assColor(hex) {
  const m = hex.replace("#", "");
  const r = m.slice(0, 2) || "FF";
  const g = m.slice(2, 4) || "FF";
  const b = m.slice(4, 6) || "FF";
  return `&H00${b}${g}${r}`.toUpperCase();
}
function assTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s % 3600 / 60);
  const ss = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}
function buildAss(cues, template, cs, W, H, durationSec, opts = {}) {
  const scale = W / 1080;
  const fontSize = Math.round(clamp(cs.fontSize, 28, 130) * scale);
  const fontByChoice = {
    bold: { name: "DejaVu Sans", scaleX: 100, italic: 0 },
    clean: { name: "Liberation Sans", scaleX: 100, italic: 0 },
    rounded: { name: "Noto Sans", scaleX: 104, italic: 0 },
    marker: { name: "DejaVu Serif", scaleX: 100, italic: -1 },
    mono: { name: "DejaVu Sans Mono", scaleX: 100, italic: 0 },
    anton: { name: "Noto Sans", scaleX: 82, italic: 0 },
    bangers: { name: "DejaVu Serif", scaleX: 96, italic: -1 },
    bebas: { name: "Noto Sans", scaleX: 76, italic: 0 },
    luckiest: { name: "DejaVu Sans", scaleX: 112, italic: 0 },
    pixel: { name: "Liberation Mono", scaleX: 100, italic: 0 },
    permanent: { name: "DejaVu Serif", scaleX: 104, italic: -1 },
    poppins: { name: "Noto Sans", scaleX: 100, italic: 0 },
    baloo: { name: "Noto Sans", scaleX: 108, italic: 0 },
    mukta: { name: "Noto Sans", scaleX: 96, italic: 0 },
    narrow: { name: "Liberation Sans", scaleX: 82, italic: 0 },
    grotesk: { name: "Liberation Sans", scaleX: 104, italic: 0 },
    serif: { name: "DejaVu Serif", scaleX: 100, italic: 0 },
    carlito: { name: "Carlito", scaleX: 100, italic: 0 },
    caladea: { name: "Caladea", scaleX: 100, italic: 0 },
    gothic: { name: "URW Gothic", scaleX: 100, italic: 0 },
    script: { name: "Z003", scaleX: 110, italic: -1 },
    "typewriter-font": { name: "Nimbus Mono PS", scaleX: 100, italic: 0 }
  };
  const fontChoice = fontByChoice[cs.font] ?? fontByChoice.bold;
  const hasDeva = cues.some((c) => /[\u0900-\u097F]/.test(c.text));
  const font = template === "hindi" || hasDeva ? "Noto Sans Devanagari" : fontChoice.name;
  const bold = cs.font === "clean" || template === "minimal-white" ? 0 : -1;
  const pos = cs.position === "auto" ? "bottom" : cs.position;
  const align = pos === "top" ? 8 : pos === "middle" || pos === "custom" ? 5 : 2;
  const marginV = pos === "top" ? Math.round(H * 0.1) : pos === "middle" || pos === "custom" ? 0 : Math.round(H * 0.16);
  const borderStyle = cs.bg || template === "boxed" ? 3 : 1;
  const boxColour = template === "box-pop" ? "&H00FFFFFF" : template === "bubble" ? assColor("#2f7cff") : "&H30000000";
  const strokeBase = template === "outline" ? 9 : borderStyle === 3 ? 9 : 5;
  const outline = Math.max(borderStyle === 3 ? Math.round(6 * scale) : 0, Math.round(strokeBase * scale * (clamp(cs.strokePct || 22, 0, 60) / 22)));
  const outlineColour = borderStyle === 3 ? boxColour : assColor(cs.stroke || "#000000");
  const shadow = borderStyle === 3 ? 0 : template === "shadow-3d" ? Math.round(7 * scale) : template === "glitch" || template === "neon-pop" || template === "ice-pop" ? Math.round(2 * scale) : 0;
  const backColour = "&H30000000";
  const spacing = template === "pixel-pop" || template === "typewriter" ? 2 : 0;
  const primary = assColor(cs.color);
  const highlight = assColor(cs.highlight);
  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    "WrapStyle: 0",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,${font},${fontSize},${primary},${primary},${outlineColour},${backColour},${bold},${fontChoice.italic},0,0,${fontChoice.scaleX},100,${spacing},0,${borderStyle},${outline},${shadow},${align},${Math.round(W * 0.055)},${Math.round(W * 0.055)},${marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"
  ];
  const wordsPerLine = Math.round(clamp(cs.wordsPerLine || 4, 1, 10));
  const anchorY = pos === "top" ? 0.14 : pos === "middle" ? 0.5 : pos === "custom" ? clamp(cs.customY || 0.78, 0.08, 0.94) : 0.82;
  const anchorX = pos === "custom" ? clamp(cs.customX || 0.5, 0.12, 0.88) : 0.5;
  const entranceTag = () => {
    switch (cs.entrance) {
      case "pop":
        return "{\\fscx40\\fscy40\\t(0,130,\\fscx112\\fscy112)\\t(130,220,\\fscx100\\fscy100)}";
      case "bounce":
        return "{\\fscx30\\fscy30\\t(0,150,\\fscx118\\fscy118)\\t(150,240,\\fscx92\\fscy92)\\t(240,340,\\fscx100\\fscy100)}";
      case "slide": {
        const fromY = pos === "top" ? Math.round(H * 0.02) : Math.round(H * 0.98);
        return `{\\move(${Math.round(W * anchorX)},${fromY},${Math.round(W * anchorX)},${Math.round(H * anchorY)},0,240)}`;
      }
      case "shake":
        return "{\\frz-4\\t(0,60,\\frz4)\\t(60,120,\\frz-3)\\t(120,180,\\frz2)\\t(180,260,\\frz0)}";
      default:
        return "";
    }
  };
  const posTag = () => {
    if (cs.entrance === "slide")
      return entranceTag();
    if (pos === "custom")
      return `{\\pos(${Math.round(W * anchorX)},${Math.round(H * anchorY)})}${entranceTag()}`;
    return entranceTag();
  };
  const templateUpper = [
    "bold-yellow",
    "neon-gaming",
    "violet-pop",
    "beast-pop",
    "box-pop",
    "neon-pop",
    "comic-pop",
    "fire-pop",
    "ice-pop",
    "outline",
    "shadow-3d",
    "meme-pop",
    "glitch",
    "bubble",
    "royal-gold",
    "mint-fresh",
    "sunset-pop",
    "sky-bold",
    "pink-pop"
  ].includes(template);
  const upper = cs.capitals === "all" ? true : cs.capitals === "spoken" ? false : templateUpper;
  const show = (w) => upper ? w.toUpperCase() : w;
  const wordByWord = template === "karaoke" || template === "typewriter" || cs.entrance === "type";
  for (const cue of cues) {
    if (cue.end <= 0 || cue.start >= durationSec)
      continue;
    const words = cue.text.replace(/[{}]/g, "").split(/\s+/).filter(Boolean);
    if (words.length === 0)
      continue;
    const chunks = [];
    for (let i = 0;i < words.length; i += wordsPerLine)
      chunks.push(words.slice(i, i + wordsPerLine));
    const cueStart = Math.max(0, cue.start);
    const cueEnd = Math.min(durationSec, Math.max(cue.end, cueStart + 0.4));
    const span = Math.max(0.4, cueEnd - cueStart);
    if (opts.multiline) {
      const longest = words.reduce((a, b) => b.length > a.length ? b : a, "");
      const text = chunks.map((chunk) => chunk.map((w) => w === longest && cs.highlight !== cs.color ? `{\\c${highlight}}${show(w)}{\\c${primary}}` : show(w)).join(" ")).join("\\N");
      lines.push(`Dialogue: 1,${assTime(cueStart)},${assTime(cueEnd)},Cap,,0,0,0,,${posTag()}${text}`);
      continue;
    }
    chunks.forEach((chunk, idx) => {
      const start = cueStart + span * idx / chunks.length;
      const end = Math.min(durationSec, cueStart + span * (idx + 1) / chunks.length);
      if (end <= start)
        return;
      if (wordByWord) {
        const per = (end - start) / chunk.length;
        chunk.forEach((_w, wi) => {
          const ws = start + per * wi;
          const we = wi === chunk.length - 1 ? end : start + per * (wi + 1);
          const text = chunk.map((w, i) => {
            if (i < wi)
              return show(w);
            if (i === wi)
              return cs.highlight !== cs.color ? `{\\c${highlight}}${show(w)}{\\c${primary}}` : show(w);
            return `{\\alpha&HFF&}${show(w)}{\\alpha&H00&}`;
          }).join(" ");
          lines.push(`Dialogue: 1,${assTime(ws)},${assTime(we)},Cap,,0,0,0,,${posTag()}${text}`);
        });
        return;
      }
      const longest = chunk.reduce((a, b) => b.length > a.length ? b : a, "");
      const text = chunk.map((w) => w === longest && cs.highlight !== cs.color ? `{\\c${highlight}}${show(w)}{\\c${primary}}` : show(w)).join(" ");
      if (template === "glitch") {
        const plain = chunk.map(show).join(" ");
        lines.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Cap,,0,0,0,,{\\c${assColor("#2dd4bf")}\\pos(${Math.round(W / 2 - 4 * scale)},${Math.round(H * anchorY)})}${plain}`, `Dialogue: 0,${assTime(start)},${assTime(end)},Cap,,0,0,0,,{\\c${assColor("#60a5fa")}\\pos(${Math.round(W / 2 + 4 * scale)},${Math.round(H * anchorY)})}${plain}`);
      }
      lines.push(`Dialogue: 1,${assTime(start)},${assTime(end)},Cap,,0,0,0,,${posTag()}${text}`);
    });
  }
  return lines.join(`
`);
}
var FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
var FONT_DEVANAGARI = existsSync("/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf") ? "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf" : FONT_BOLD;
function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(text);
}
function wrapText(text, maxChars) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line)
    lines.push(line);
  return lines.slice(0, 3).join(`
`);
}
var RANGE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
async function fetchRange(url, start, end) {
  for (let attempt = 0;attempt < 1; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": RANGE_UA,
          Referer: "https://www.youtube.com/",
          Range: `bytes=${start}-${end}`
        },
        signal: AbortSignal.timeout(4000)
      });
      if (res.status !== 206 && res.status !== 200)
        continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0)
        return buf;
    } catch {}
  }
  return null;
}
function parseSidx(head) {
  let i = 0;
  let sidxOff = -1;
  let firstMoof = -1;
  while (i + 8 <= head.length) {
    const size = head.readUInt32BE(i);
    const type = head.toString("latin1", i + 4, i + 8);
    if (size < 8)
      return null;
    if (type === "sidx")
      sidxOff = i;
    if (type === "moof") {
      firstMoof = i;
      break;
    }
    i += size;
  }
  if (sidxOff < 0 || firstMoof < 0)
    return null;
  const sidxSize = head.readUInt32BE(sidxOff);
  if (sidxOff + sidxSize > head.length)
    return null;
  let off = sidxOff + 8;
  const version = head[off];
  off += 4;
  off += 4;
  const timescale = head.readUInt32BE(off);
  off += 4;
  off += version === 1 ? 16 : 8;
  off += 2;
  const refCount = head.readUInt16BE(off);
  off += 2;
  if (!timescale || refCount === 0 || off + refCount * 12 > head.length)
    return null;
  const segments = [];
  let t = 0;
  let b = firstMoof;
  for (let k = 0;k < refCount; k++) {
    const refSize = head.readUInt32BE(off) & 2147483647;
    const dur = head.readUInt32BE(off + 4) / timescale;
    off += 12;
    segments.push({ startSec: t, endSec: t + dur, startByte: b, endByte: b + refSize });
    t += dur;
    b += refSize;
  }
  return { headBytes: firstMoof, segments };
}
function trackIndexCachePath(cacheDir, url) {
  try {
    const u = new URL(url);
    const id = u.searchParams.get("id") ?? "";
    const itag = u.searchParams.get("itag") ?? "";
    if (!id || !itag)
      return null;
    let h = 0;
    const raw = `${id}|${itag}`;
    for (let i = 0;i < raw.length; i++)
      h = Math.imul(h, 31) + raw.charCodeAt(i) >>> 0;
    return join(cacheDir, `track-index-${h.toString(16)}-${itag}.json`);
  } catch {
    return null;
  }
}
async function getTrackIndex(url, cacheDir) {
  const started = Date.now();
  const cachePath = cacheDir ? trackIndexCachePath(cacheDir, url) : null;
  if (cachePath && existsSync(cachePath)) {
    try {
      const cached = JSON.parse(readFileSync(cachePath, "utf8"));
      if (Date.now() - cached.savedAt < 6 * 60 * 60 * 1000 && cached.segments.length > 0) {
        return {
          head: Buffer.from(cached.headBase64, "base64"),
          headBytes: cached.headBytes,
          segments: cached.segments,
          debug: `index-cache:${Date.now() - started}ms,headBytes=${cached.headBytes},segs=${cached.segments.length}`
        };
      }
    } catch {}
  }
  const headPartMs = [];
  const timedRange = async (s, e) => {
    const t = Date.now();
    const r = await fetchRange(url, s, e);
    headPartMs.push(Date.now() - t);
    return r;
  };
  let head = await timedRange(0, 32767);
  if (head && !parseSidx(head)) {
    const rest = await Promise.all([
      timedRange(32768, 65535),
      timedRange(65536, 98303),
      timedRange(98304, 131071)
    ]);
    head = rest.every(Boolean) ? Buffer.concat([head, ...rest]) : await fetchRange(url, 0, 131071);
  }
  let result = null;
  if (head) {
    const parsed = parseSidx(head);
    if (parsed)
      result = {
        head,
        headBytes: parsed.headBytes,
        segments: parsed.segments,
        debug: `head128k:${Date.now() - started}ms[parts=${headPartMs.join("/")}],headBytes=${parsed.headBytes},segs=${parsed.segments.length}`
      };
  }
  if (!result) {
    if (!head)
      return null;
    const bigHead = await fetchRange(url, 0, 1048575);
    if (!bigHead)
      return null;
    const parsed = parseSidx(bigHead);
    if (!parsed)
      return null;
    result = {
      head: bigHead,
      headBytes: parsed.headBytes,
      segments: parsed.segments,
      debug: `head1m:${Date.now() - started}ms,headBytes=${parsed.headBytes},segs=${parsed.segments.length}`
    };
  }
  if (cachePath) {
    try {
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(cachePath, JSON.stringify({
        headBase64: result.head.subarray(0, result.headBytes).toString("base64"),
        headBytes: result.headBytes,
        segments: result.segments,
        savedAt: Date.now()
      }));
    } catch {}
  }
  return result;
}
async function downloadRangedTrack(url, startSec, endSec, cacheDir, fileName, index) {
  const parsed = index ?? await getTrackIndex(url, cacheDir);
  if (!parsed)
    return null;
  const head = parsed.head;
  const chosen = parsed.segments.filter((s) => s.endSec > startSec && s.startSec < endSec);
  if (chosen.length === 0)
    return null;
  const byteStart = chosen[0].startByte;
  const byteEnd = chosen[chosen.length - 1].endByte - 1;
  const chunkSize = 131072;
  const ranges = [];
  for (let s = byteStart;s <= byteEnd; s += chunkSize)
    ranges.push({ s, e: Math.min(byteEnd, s + chunkSize - 1) });
  const parts = new Array(ranges.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < ranges.length) {
      const idx = next++;
      const r = ranges[idx];
      parts[idx] = await fetchRange(url, r.s, r.e);
    }
  };
  await Promise.all(Array.from({ length: Math.min(24, ranges.length) }, () => worker()));
  for (let round = 0;round < 1; round++) {
    const missing = parts.map((part, idx) => part === null ? idx : -1).filter((idx) => idx >= 0);
    if (missing.length === 0)
      break;
    await Promise.all(missing.map(async (idx) => {
      const r = ranges[idx];
      parts[idx] = await fetchRange(url, r.s, r.e);
    }));
  }
  if (parts.some((p) => p === null))
    return null;
  const outPath = join(cacheDir, fileName);
  writeFileSync(outPath, Buffer.concat([head.subarray(0, parsed.headBytes), ...parts]));
  return {
    path: outPath,
    offsetSec: Math.max(0, startSec - chosen[0].startSec),
    debug: `${parsed.debug},segBytes=${byteEnd - byteStart + 1},chunks=${ranges.length}`
  };
}
async function downloadDashChunk(urls, startSec, endSec, cacheDir, fileName) {
  const segDur = 2;
  const sqStart = Math.max(0, Math.floor(startSec / segDur));
  const sqEnd = Math.max(sqStart + 1, Math.ceil(endSec / segDur));
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const fetchSq = async (url, sq) => {
    for (let attempt = 0;attempt < 3; attempt++) {
      try {
        const sep = url.includes("?") ? "&" : "?";
        const res = await fetch(`${url}${sep}sq=${sq}`, {
          signal: AbortSignal.timeout(5000)
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 200)
            return buf;
        }
      } catch {}
    }
    return null;
  };
  const tracks = [];
  for (let t = 0;t < Math.min(2, urls.length); t++) {
    const sqs = Array.from({ length: sqEnd - sqStart }, (_, i) => sqStart + i);
    const parts = await Promise.all(sqs.map((sq) => fetchSq(urls[t], sq)));
    if (parts.some((part) => part === null)) {
      return {
        ok: false,
        error: "A stream segment could not be downloaded. Retrying automatically...",
        path: null,
        durationSec: 0,
        offsetSec: 0
      };
    }
    const trackPath = join(cacheDir, `dash-track-${stamp}-${t}.mp4`);
    writeFileSync(trackPath, Buffer.concat(parts));
    tracks.push(trackPath);
  }
  const outPath = join(cacheDir, fileName);
  const muxArgs = tracks.length >= 2 ? [
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    tracks[0],
    "-i",
    tracks[1],
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-vf",
    "setpts=N/(30*TB)",
    "-af",
    "asetpts=N/SR/TB",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "18",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    "-y",
    outPath
  ] : [
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    tracks[0],
    "-vf",
    "setpts=N/(30*TB)",
    "-af",
    "asetpts=N/SR/TB",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "18",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    "-y",
    outPath
  ];
  const mux = await run("ffmpeg", muxArgs, { timeoutMs: 25000 });
  if (mux.code !== 0 || !existsSync(outPath)) {
    return {
      ok: false,
      error: `Segment download failed: ${mux.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "mux error"}. Tap Retry.`,
      path: null,
      durationSec: 0,
      offsetSec: 0
    };
  }
  const probed = await probe(outPath);
  const wantDur = endSec - startSec;
  if (!probed || probed.durationSec < Math.min(3, wantDur - 2)) {
    return {
      ok: false,
      error: "The downloaded segment was empty. Retrying automatically...",
      path: null,
      durationSec: 0,
      offsetSec: 0
    };
  }
  return {
    ok: true,
    error: null,
    path: outPath,
    durationSec: probed.durationSec,
    offsetSec: Math.max(0, startSec - sqStart * segDur)
  };
}
async function downloadChunkToFile(urls, startSec, endSec, cacheDir, fileName) {
  mkdirSync(cacheDir, { recursive: true });
  const outPath = join(cacheDir, fileName);
  const wantDur = endSec - startSec;
  const fail = (error) => ({
    ok: false,
    error,
    path: null,
    durationSec: 0,
    offsetSec: 0,
    audioPath: null,
    audioOffsetSec: 0
  });
  if (urls[0]?.includes("source=yt_live_broadcast")) {
    const dash = await downloadDashChunk(urls, startSec, endSec, cacheDir, fileName);
    return { ...dash, audioPath: null, audioOffsetSec: 0 };
  }
  if (urls.length === 0)
    return fail("No downloadable stream URL is available. Tap Retry to refresh the link.");
  if (urls.length === 1 && isHlsUrl(urls[0])) {
    const hls = await downloadHlsRange(urls[0], startSec, endSec, cacheDir, fileName);
    if (hls)
      return {
        ok: true,
        error: null,
        path: hls.path,
        durationSec: hls.durationSec,
        offsetSec: hls.offsetSec,
        audioPath: null,
        audioOffsetSec: 0,
        debug: "hls-range"
      };
  }
  const rangedStarted = Date.now();
  let rangedDebug = "ranged:skipped";
  try {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const [video, audio] = await Promise.all([
      downloadRangedTrack(urls[0], startSec, endSec, cacheDir, `ranged-v-${stamp}.mp4`),
      urls.length >= 2 ? downloadRangedTrack(urls[1], startSec, endSec, cacheDir, `ranged-a-${stamp}.m4a`) : Promise.resolve(null)
    ]);
    rangedDebug = `ranged:v=${video ? `ok[${video.debug}]` : "null"},a=${audio ? `ok[${audio.debug}]` : "null"},${Date.now() - rangedStarted}ms`;
    if (video && (urls.length < 2 || audio)) {
      return {
        ok: true,
        error: null,
        path: video.path,
        durationSec: wantDur,
        offsetSec: video.offsetSec,
        audioPath: audio?.path ?? null,
        audioOffsetSec: audio?.offsetSec ?? 0,
        debug: rangedDebug
      };
    }
    if (video && urls.length >= 2) {
      const ua2 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
      const aPath = join(cacheDir, `ranged-a-ff-${stamp}.m4a`);
      const aRes = await run("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-user_agent",
        ua2,
        "-referer",
        "https://www.youtube.com/",
        "-ss",
        String(Math.max(0, startSec)),
        "-t",
        String(wantDur + 1),
        "-i",
        urls[1],
        "-map",
        "0:a:0",
        "-c",
        "copy",
        "-y",
        aPath
      ], { timeoutMs: 6000 });
      if (aRes.code === 0 && existsSync(aPath)) {
        return {
          ok: true,
          error: null,
          path: video.path,
          durationSec: wantDur,
          offsetSec: video.offsetSec,
          audioPath: aPath,
          audioOffsetSec: 0,
          debug: `${rangedDebug}+audio-ffmpeg:${Date.now() - rangedStarted}ms`
        };
      }
      return {
        ok: true,
        error: null,
        path: video.path,
        durationSec: wantDur,
        offsetSec: video.offsetSec,
        audioPath: null,
        audioOffsetSec: 0,
        debug: `${rangedDebug}+no-audio`
      };
    }
  } catch (e) {
    rangedDebug = `ranged:threw ${e instanceof Error ? e.message.slice(0, 80) : ""}`;
  }
  if (Date.now() - rangedStarted > 12000) {
    return {
      ...fail("The stream is answering slowly right now. Retrying automatically..."),
      debug: rangedDebug
    };
  }
  const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const inputArgs = (url) => [
    "-hide_banner",
    "-loglevel",
    "error",
    "-user_agent",
    ua,
    "-referer",
    "https://www.youtube.com/",
    "-ss",
    String(Math.max(0, startSec)),
    "-t",
    String(wantDur + 1),
    "-i",
    url
  ];
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  if (urls.length >= 2) {
    const vPath = join(cacheDir, `chunk-v-${stamp}.mp4`);
    const aPath = join(cacheDir, `chunk-a-${stamp}.m4a`);
    const [vRes, aRes] = await Promise.all([
      run("ffmpeg", [...inputArgs(urls[0]), "-map", "0:v:0", "-c", "copy", "-y", vPath], { timeoutMs: 18000 }),
      run("ffmpeg", [...inputArgs(urls[1]), "-map", "0:a:0", "-c", "copy", "-y", aPath], { timeoutMs: 18000 })
    ]);
    if (vRes.code !== 0 || aRes.code !== 0) {
      const bad = vRes.code !== 0 ? vRes : aRes;
      return fail(`Segment download failed: ${bad.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "network error"}. Tap Retry.`);
    }
    const mux = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      vPath,
      "-i",
      aPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c",
      "copy",
      "-avoid_negative_ts",
      "make_zero",
      "-movflags",
      "+faststart",
      "-y",
      outPath
    ], { timeoutMs: 15000 });
    if (mux.code !== 0)
      return fail(`Segment download failed: ${mux.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "mux error"}. Tap Retry.`);
  } else {
    const dl = await run("ffmpeg", [
      ...inputArgs(urls[0]),
      "-c",
      "copy",
      "-avoid_negative_ts",
      "make_zero",
      "-movflags",
      "+faststart",
      "-y",
      outPath
    ], { timeoutMs: 18000 });
    if (dl.code !== 0)
      return fail(`Segment download failed: ${dl.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "network error"}. Tap Retry.`);
  }
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, wantDur - 2))
    return fail("The downloaded segment was empty. The link may be blocked right now. Retrying automatically...");
  return {
    ok: true,
    error: null,
    path: outPath,
    durationSec: probed.durationSec,
    offsetSec: 0,
    audioPath: null,
    audioOffsetSec: 0,
    debug: `${rangedDebug} -> ffmpeg-seek:${Date.now() - rangedStarted}ms`
  };
}
function isHlsUrl(url) {
  return /\.m3u8($|\?)/.test(url) || url.includes("/playlist/") || url.includes("live-video.net") || url.includes("ttvnw.net");
}
async function fetchHlsSegments(playlistUrl) {
  try {
    let url = playlistUrl;
    for (let hop = 0;hop < 3; hop++) {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": FAST_UA }
      });
      if (!res.ok)
        return null;
      const text = await res.text();
      if (!text.includes("#EXTM3U"))
        return null;
      const lines = text.split(`
`).map((l) => l.trim()).filter(Boolean);
      const variants = [];
      for (let i = 0;i < lines.length; i++) {
        if (lines[i].startsWith("#EXT-X-STREAM-INF")) {
          const h = Number(lines[i].match(/RESOLUTION=\d+x(\d+)/)?.[1] ?? 0);
          const next = lines[i + 1];
          if (next && !next.startsWith("#"))
            variants.push({ url: new URL(next, url).toString(), height: h });
        }
      }
      if (variants.length > 0) {
        variants.sort((a, b) => a.height - b.height);
        const pick = [...variants].reverse().find((v) => v.height > 0 && v.height <= 720) ?? variants[0];
        url = pick.url;
        continue;
      }
      const segments = [];
      let acc = 0;
      let pendingDur = null;
      let pendingTitle = "";
      for (const line of lines) {
        if (line.startsWith("#EXTINF:")) {
          pendingDur = Number(line.slice(8).split(",")[0]) || 0;
          pendingTitle = line.slice(8).split(",").slice(1).join(",");
        } else if (!line.startsWith("#") && pendingDur !== null) {
          segments.push({
            url: new URL(line, url).toString(),
            dur: pendingDur,
            start: acc,
            title: pendingTitle
          });
          acc += pendingDur;
          pendingDur = null;
          pendingTitle = "";
        }
      }
      if (segments.length === 0)
        return null;
      return {
        segments,
        totalDur: acc,
        isLive: !text.includes("#EXT-X-ENDLIST")
      };
    }
    return null;
  } catch {
    return null;
  }
}
async function downloadHlsSegmentsToFile(segments, cacheDir, outPath) {
  if (segments.length === 0)
    return false;
  mkdirSync(cacheDir, { recursive: true });
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const paths = segments.map((_, i) => join(cacheDir, `hls-${stamp}-${i}.ts`));
  let idx = 0;
  let failed = false;
  const worker = async () => {
    while (idx < segments.length && !failed) {
      const i = idx++;
      let ok = false;
      for (let attempt = 0;attempt < 3 && !ok; attempt++) {
        try {
          const res = await fetch(segments[i].url, {
            signal: AbortSignal.timeout(30000),
            headers: { "user-agent": FAST_UA }
          });
          if (!res.ok)
            continue;
          const bytes = new Uint8Array(await res.arrayBuffer());
          if (bytes.length < 1000)
            continue;
          writeFileSync(paths[i], bytes);
          ok = true;
        } catch {}
      }
      if (!ok)
        failed = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, segments.length) }, worker));
  if (failed)
    return false;
  const listPath = join(cacheDir, `hls-list-${stamp}.txt`);
  writeFileSync(listPath, paths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join(`
`));
  const mux = await run("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listPath,
    "-c",
    "copy",
    "-avoid_negative_ts",
    "make_zero",
    "-movflags",
    "+faststart",
    "-y",
    outPath
  ], { timeoutMs: 60000 });
  return mux.code === 0 && existsSync(outPath);
}
async function downloadHlsRange(playlistUrl, startSec, endSec, cacheDir, fileName) {
  const pl = await fetchHlsSegments(playlistUrl);
  if (!pl || pl.isLive)
    return null;
  const wanted = pl.segments.filter((seg) => seg.start + seg.dur > startSec && seg.start < endSec);
  if (wanted.length === 0)
    return null;
  const outPath = join(cacheDir, fileName);
  if (!await downloadHlsSegmentsToFile(wanted, cacheDir, outPath))
    return null;
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, endSec - startSec - 2))
    return null;
  return {
    path: outPath,
    offsetSec: Math.max(0, startSec - wanted[0].start),
    durationSec: probed.durationSec
  };
}
async function scanEnergyPerSecond(input, offsetSec, windowSec, isRemote) {
  const seek = isRemote ? ["-user_agent", FAST_UA, "-ss", String(Math.max(0, offsetSec))] : ["-ss", String(Math.max(0, offsetSec))];
  const [audio, video] = await Promise.all([
    run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "info",
      ...seek,
      "-t",
      String(windowSec),
      "-i",
      input,
      "-vn",
      "-af",
      "aresample=8000,asetnsamples=n=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level",
      "-f",
      "null",
      "-"
    ], { timeoutMs: isRemote ? 45000 : 90000 }),
    run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "info",
      ...seek,
      "-t",
      String(windowSec),
      "-i",
      input,
      "-an",
      "-vf",
      "fps=2,scale=320:-2,select='gte(scene,0)',metadata=print:key=lavfi.scene_score",
      "-f",
      "null",
      "-"
    ], { timeoutMs: isRemote ? 45000 : 90000 })
  ]);
  const rmsDb = [];
  for (const m of audio.stderr.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)) {
    const v = m[1] === "-inf" ? -80 : Number(m[1]);
    if (Number.isFinite(v))
      rmsDb.push(Math.max(-80, v));
  }
  const sceneHalf = [];
  for (const m of video.stderr.matchAll(/scene_score=([\d.]+)/g))
    sceneHalf.push(Number(m[1]) || 0);
  const scene = [];
  for (let i = 0;i < sceneHalf.length; i += 2)
    scene.push(Math.max(sceneHalf[i] ?? 0, sceneHalf[i + 1] ?? 0));
  if (rmsDb.length < 5 && scene.length < 5)
    return null;
  return { rmsDb, scene };
}
function pickEnergyWindows(windows, clipLengthSec, count, durationSec) {
  const len = Math.max(10, Math.min(clipLengthSec, durationSec || clipLengthSec));
  const allRms = windows.flatMap((w) => w.rmsDb).sort((a, b) => a - b);
  if (allRms.length === 0)
    return [];
  const floor = allRms[Math.floor(allRms.length * 0.25)] ?? -50;
  const ceil = allRms[Math.floor(allRms.length * 0.98)] ?? -10;
  const span = Math.max(6, ceil - floor);
  const candidates = [];
  for (const w of windows) {
    const n = Math.max(w.rmsDb.length, w.scene.length);
    const perSec = [];
    for (let i = 0;i < n; i++) {
      const loud = Math.min(1, Math.max(0, ((w.rmsDb[i] ?? floor) - floor) / span));
      const scene = Math.min(1, (w.scene[i] ?? 0) * 2.5);
      perSec.push(loud * 0.75 + scene * 0.25);
    }
    const step = 2;
    for (let s = 0;s + Math.min(len, n) <= n; s += step) {
      const end = Math.min(n, s + len);
      let sum = 0;
      let peak = 0;
      for (let i = s;i < end; i++) {
        sum += perSec[i];
        peak = Math.max(peak, perSec[i]);
      }
      const score = sum / Math.max(1, end - s) + peak * 0.35;
      const rmsSlice = w.rmsDb.slice(s, end);
      candidates.push({
        startSec: Math.round(w.baseSec + s),
        endSec: Math.round(w.baseSec + s + len),
        score: Math.round(score * 1000) / 1000,
        loudDb: rmsSlice.length ? Math.round(Math.max(...rmsSlice) * 10) / 10 : -80,
        scene: Math.round(Math.max(0, ...w.scene.slice(s, end)) * 1000) / 1000
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= count)
      break;
    if (durationSec > 0 && cand.endSec > durationSec + 2)
      continue;
    if (picked.some((p) => cand.startSec < p.endSec && cand.endSec > p.startSec))
      continue;
    picked.push(cand);
  }
  return picked.sort((a, b) => b.score - a.score);
}
function channelSlugFromUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
    const first = u.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host === "twitch.tv" && /^[A-Za-z0-9_]{3,25}$/.test(first))
      return { platform: "twitch", slug: first.toLowerCase() };
    if (host === "kick.com" && /^[A-Za-z0-9_-]{3,30}$/.test(first))
      return { platform: "kick", slug: first.toLowerCase() };
  } catch {}
  return null;
}
var TWITCH_GQL_CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko";
async function twitchGql(query) {
  try {
    const res = await fetch("https://gql.twitch.tv/gql", {
      method: "POST",
      signal: AbortSignal.timeout(1e4),
      headers: {
        "Client-Id": TWITCH_GQL_CLIENT_ID,
        "Content-Type": "application/json",
        "user-agent": FAST_UA
      },
      body: JSON.stringify({ query })
    });
    if (!res.ok)
      return null;
    const data = await res.json();
    return data.data ?? null;
  } catch {
    return null;
  }
}
async function enrichLiveMeta(url) {
  const ch = channelSlugFromUrl(url);
  if (!ch)
    return null;
  if (ch.platform === "twitch") {
    const data = await twitchGql(`query{user(login:"${ch.slug}"){stream{title viewersCount createdAt previewImageURL(width:640,height:360) game{name}}}}`);
    const stream = data?.user?.stream;
    if (!stream)
      return null;
    return {
      title: typeof stream.title === "string" ? stream.title : null,
      viewers: typeof stream.viewersCount === "number" ? stream.viewersCount : null,
      thumbnailUrl: typeof stream.previewImageURL === "string" ? stream.previewImageURL : null,
      startedAtSec: typeof stream.createdAt === "string" ? Math.floor(Date.parse(stream.createdAt) / 1000) || null : null,
      category: typeof stream.game?.name === "string" ? stream.game.name : null
    };
  }
  try {
    const res = await fetch(`https://kick.com/api/v1/channels/${ch.slug}`, {
      signal: AbortSignal.timeout(1e4),
      headers: { "user-agent": FAST_UA, accept: "application/json" }
    });
    if (!res.ok)
      return null;
    const data = await res.json();
    const ls = data.livestream;
    if (!ls)
      return null;
    return {
      title: ls.session_title ?? null,
      viewers: typeof ls.viewer_count === "number" ? ls.viewer_count : null,
      thumbnailUrl: ls.thumbnail?.url ?? null,
      startedAtSec: ls.start_time ? Math.floor(Date.parse(`${ls.start_time.replace(" ", "T")}Z`) / 1000) || null : null,
      category: ls.categories?.[0]?.name ?? null
    };
  } catch {
    return null;
  }
}
function kindForCategory(category) {
  const c = (category ?? "").toLowerCase();
  if (/just chatting|talk|podcast/.test(c))
    return "Just Chatting";
  if (/irl|travel|outdoor/.test(c))
    return "IRL";
  if (/music|dj/.test(c))
    return "Music";
  if (/sport|football|cricket|soccer|basketball/.test(c))
    return "Sports";
  if (/news/.test(c))
    return "News";
  return "Games";
}
async function fetchTwitchLiveCatalog() {
  const data = await twitchGql(`query{streams(first:24,options:{sort:VIEWER_COUNT}){edges{node{title viewersCount broadcaster{login displayName} game{name} previewImageURL(width:640,height:360) createdAt}}}}`);
  const edges = data?.streams?.edges ?? [];
  const rows = [];
  for (const edge of edges) {
    const node = edge.node;
    if (!node)
      continue;
    const broadcaster = node.broadcaster;
    if (!broadcaster?.login)
      continue;
    const category = typeof node.game?.name === "string" ? node.game.name : null;
    if (category && /slots|casino/i.test(category))
      continue;
    rows.push({
      platform: "twitch",
      title: typeof node.title === "string" ? node.title.slice(0, 300) : "Live stream",
      streamer: (broadcaster.displayName ?? broadcaster.login).slice(0, 120),
      category,
      kind: kindForCategory(category),
      language: null,
      viewers: typeof node.viewersCount === "number" ? node.viewersCount : null,
      url: `https://www.twitch.tv/${broadcaster.login}`,
      thumbnailUrl: typeof node.previewImageURL === "string" ? node.previewImageURL : null,
      startedAtSec: typeof node.createdAt === "string" ? Math.floor(Date.parse(node.createdAt) / 1000) || null : null
    });
  }
  return rows;
}
var KICK_TRENDING_SLUGS = [
  "xqc",
  "adinross",
  "trainwreckstv",
  "n3on",
  "roshtein",
  "zackrawrr",
  "sneako",
  "jynxzi",
  "caseoh",
  "scump",
  "gaules",
  "stableronaldo",
  "jasontheween",
  "plaqueboymax",
  "yourrage",
  "emiru",
  "pokimane",
  "hasanabi",
  "asmongold",
  "summit1g",
  "shroud",
  "tarik",
  "tenz",
  "ibai",
  "auronplay",
  "rubius",
  "ishowspeed",
  "kaicenat",
  "classybeef",
  "brucedropemoff",
  "agent00",
  "fazeclan",
  "extraemily",
  "valkyrae"
];
async function fetchKickLiveCatalog() {
  const rows = await Promise.all(KICK_TRENDING_SLUGS.map(async (slug) => {
    try {
      const res = await fetch(`https://kick.com/api/v1/channels/${slug}`, {
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": FAST_UA, accept: "application/json" }
      });
      if (!res.ok)
        return null;
      const data = await res.json();
      const ls = data.livestream;
      if (!ls)
        return null;
      const category = ls.categories?.[0]?.name ?? null;
      if (category && /slots|casino/i.test(category))
        return null;
      return {
        platform: "kick",
        title: (ls.session_title ?? "Live stream").slice(0, 300),
        streamer: (data.user?.username ?? slug).slice(0, 120),
        category,
        kind: kindForCategory(category),
        language: null,
        viewers: typeof ls.viewer_count === "number" ? ls.viewer_count : null,
        url: `https://kick.com/${slug}`,
        thumbnailUrl: ls.thumbnail?.url ?? null,
        startedAtSec: ls.start_time ? Math.floor(Date.parse(`${ls.start_time.replace(" ", "T")}Z`) / 1000) || null : null
      };
    } catch {
      return null;
    }
  }));
  return rows.filter((r) => !!r).sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0));
}
async function captureLiveHls(playlistUrl, captureDurSec, cacheDir, outPath) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const seen = new Set;
  const paths = [];
  let collected = 0;
  let failures = 0;
  const deadline = Date.now() + (captureDurSec + 45) * 1000;
  const fetchSeg = async (seg) => {
    const path = join(cacheDir, `livecap-${stamp}-${paths.length}.ts`);
    for (let attempt = 0;attempt < 3; attempt++) {
      try {
        const res = await fetch(seg.url, {
          signal: AbortSignal.timeout(20000),
          headers: { "user-agent": FAST_UA }
        });
        if (!res.ok)
          continue;
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length < 1000)
          continue;
        writeFileSync(path, bytes);
        paths.push(path);
        collected += seg.dur;
        return true;
      } catch {}
    }
    return false;
  };
  while (collected < captureDurSec && Date.now() < deadline) {
    const pl = await fetchHlsSegments(playlistUrl);
    if (!pl) {
      failures += 1;
      if (failures >= 5)
        return {
          ok: false,
          error: "The live feed could not be read. The stream may have ended or the link expired. Retrying automatically...",
          durationSec: collected
        };
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    failures = 0;
    let added = false;
    for (const seg of pl.segments) {
      if (collected >= captureDurSec)
        break;
      if (seen.has(seg.url))
        continue;
      seen.add(seg.url);
      if (/amazon|stitched-ad/i.test(seg.title))
        continue;
      if (await fetchSeg(seg))
        added = true;
    }
    if (collected >= captureDurSec)
      break;
    if (!added)
      await new Promise((r) => setTimeout(r, 1500));
  }
  if (paths.length === 0 || collected < Math.min(10, captureDurSec - 5))
    return {
      ok: false,
      error: "The live capture came back too short. The stream may have ended. Retrying automatically...",
      durationSec: collected
    };
  const listPath = join(cacheDir, `livecap-list-${stamp}.txt`);
  writeFileSync(listPath, paths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join(`
`));
  const mux = await run("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listPath,
    "-c",
    "copy",
    "-avoid_negative_ts",
    "make_zero",
    "-movflags",
    "+faststart",
    "-y",
    outPath
  ], { timeoutMs: 60000 });
  if (mux.code !== 0 || !existsSync(outPath))
    return {
      ok: false,
      error: "Live capture join failed. Retrying automatically...",
      durationSec: collected
    };
  const probed = await probe(outPath);
  return {
    ok: true,
    error: null,
    durationSec: probed?.durationSec ?? collected
  };
}
async function downloadLiveChunk(manifestUrl, edgeSq, segDur, backSec, clipDurationSec, partOffsetSec, partDurationSec, cacheDir, fileName) {
  mkdirSync(cacheDir, { recursive: true });
  const outPath = join(cacheDir, fileName);
  const manifest = await fetchLiveManifest(manifestUrl);
  if (manifest && edgeSq !== null) {
    const seg = segDur && segDur > 0 ? segDur : manifest.segDur;
    const bufferSec = 20;
    const partEndAgo = backSec + bufferSec + (clipDurationSec - (partOffsetSec + partDurationSec));
    const partStartAgo = partEndAgo + partDurationSec;
    const endSq = edgeSq - Math.floor(partEndAgo / seg);
    const startSq = endSq - Math.ceil(partDurationSec / seg);
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const segPaths = [];
    const fetches = [];
    for (let sq = startSq;sq <= endSq; sq++) {
      const url = manifest.segmentTemplate.replace(/\/sq\/\d+\//, `/sq/${sq}/`);
      const segPath = join(cacheDir, `live-seg-${stamp}-${sq}.ts`);
      segPaths.push(segPath);
      fetches.push((async () => {
        for (let attempt = 0;attempt < 3; attempt++) {
          try {
            const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
            if (!res.ok)
              continue;
            const bytes = new Uint8Array(await res.arrayBuffer());
            if (bytes.length < 1e4)
              continue;
            writeFileSync(segPath, bytes);
            return true;
          } catch {}
        }
        return false;
      })());
    }
    const results = await Promise.all(fetches);
    if (results.some((r) => !r)) {
      return {
        ok: false,
        error: "A live segment could not be downloaded. The stream may have just ended or the connection dropped. Retrying automatically...",
        path: null,
        offsetSec: 0
      };
    }
    const listPath = join(cacheDir, `live-list-${stamp}.txt`);
    writeFileSync(listPath, segPaths.map((path) => `file '${path.replace(/'/g, "'\\''")}'`).join(`
`));
    const mux = await run("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c",
      "copy",
      "-avoid_negative_ts",
      "make_zero",
      "-movflags",
      "+faststart",
      "-y",
      outPath
    ], { timeoutMs: 60000 });
    if (mux.code !== 0 || !existsSync(outPath)) {
      return {
        ok: false,
        error: `Live segment join failed: ${mux.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "ffmpeg error"}`,
        path: null,
        offsetSec: 0
      };
    }
    const coveredAgo = (edgeSq - startSq + 1) * seg;
    const offsetSec = Math.max(0, coveredAgo - partStartAgo);
    return { ok: true, error: null, path: outPath, offsetSec };
  }
  if (isHlsUrl(manifestUrl)) {
    const pl = await fetchHlsSegments(manifestUrl);
    if (pl && pl.isLive) {
      const partEndAgo = backSec + 20 + (clipDurationSec - (partOffsetSec + partDurationSec));
      const partStartAgo = partEndAgo + partDurationSec;
      if (partStartAgo <= pl.totalDur - 1) {
        const fromSec = pl.totalDur - partStartAgo;
        const toSec = pl.totalDur - partEndAgo;
        const wanted = pl.segments.filter((seg) => seg.start + seg.dur > fromSec && seg.start < toSec && !/amazon|stitched-ad/i.test(seg.title));
        if (wanted.length > 0 && await downloadHlsSegmentsToFile(wanted, cacheDir, outPath)) {
          const probedTail = await probe(outPath);
          if (probedTail && probedTail.durationSec >= Math.min(3, partDurationSec - 2))
            return {
              ok: true,
              error: null,
              path: outPath,
              offsetSec: Math.max(0, fromSec - wanted[0].start)
            };
        }
      }
    }
  }
  if (isHlsUrl(manifestUrl)) {
    const cap = await captureLiveHls(manifestUrl, partDurationSec + 2, cacheDir, outPath);
    if (cap.ok)
      return { ok: true, error: null, path: outPath, offsetSec: 0 };
    return { ok: false, error: cap.error, path: null, offsetSec: 0 };
  }
  const rec = await run("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-rw_timeout",
    "15000000",
    "-user_agent",
    FAST_UA,
    "-live_start_index",
    "-2",
    "-i",
    manifestUrl,
    "-t",
    String(partDurationSec + 1),
    "-c",
    "copy",
    "-avoid_negative_ts",
    "make_zero",
    "-movflags",
    "+faststart",
    "-y",
    outPath
  ], { timeoutMs: (partDurationSec + 45) * 1000 });
  if (rec.code !== 0 || !existsSync(outPath)) {
    return {
      ok: false,
      error: `Live recording failed: ${rec.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "network error"}. Retrying automatically...`,
      path: null,
      offsetSec: 0
    };
  }
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, partDurationSec - 2)) {
    return {
      ok: false,
      error: "The live recording came back empty. The stream may have ended. Retrying automatically...",
      path: null,
      offsetSec: 0
    };
  }
  return { ok: true, error: null, path: outPath, offsetSec: 0 };
}
var TRENDING_SEED_AT = 1798611103270;
var TRENDING_SEED = [
  {
    platform: "youtube",
    title: "First Trade 30th December 2026: Zee Business Live | Share Market Live Updates | Stock Market News",
    streamer: "Zee Business",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 16944,
    url: "https://www.youtube.com/watch?v=UpZxWs9x7Bk",
    thumbnailUrl: "https://i.ytimg.com/vi/UpZxWs9x7Bk/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "lofi hip hop radio \uD83D\uDCDA beats to relax/study to",
    streamer: "Lofi Girl",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 7263,
    url: "https://www.youtube.com/watch?v=rFZHOHl-L8A",
    thumbnailUrl: "https://i.ytimg.com/vi/rFZHOHl-L8A/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDD34LIVE - SOU ADM DA GARENA NO FREE FIRE! campeonato hoje",
    streamer: "Apelapato999",
    category: "Free Fire",
    kind: "Games",
    language: "Hindi",
    viewers: 5413,
    url: "https://www.youtube.com/watch?v=RH3OwTq5EkM",
    thumbnailUrl: "https://i.ytimg.com/vi/RH3OwTq5EkM/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Aaj Ki Taja Khabar LIVE: \u0906\u091C \u0915\u0940 \u0924\u093E\u091C\u093E 100 \u092C\u0921\u093C\u0940 \u0916\u092C\u0930\u0947\u0902 | Headlines | Hindi News | 30 December | Breaking",
    streamer: "ABP NEWS",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 3586,
    url: "https://www.youtube.com/watch?v=LAqD6xyab74",
    thumbnailUrl: "https://i.ytimg.com/vi/LAqD6xyab74/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "lofi hip hop radio \uD83D\uDCA4 beats to sleep/chill to",
    streamer: "Lofi Girl",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 2622,
    url: "https://www.youtube.com/watch?v=JD-kMIpDfnY",
    thumbnailUrl: "https://i.ytimg.com/vi/JD-kMIpDfnY/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Zee Business 24x7 Live | Share Market Live Updates | Stock Market News | Zee Biz",
    streamer: "Zee Business",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 2399,
    url: "https://www.youtube.com/watch?v=Br3J_1l_Jlw",
    thumbnailUrl: "https://i.ytimg.com/vi/Br3J_1l_Jlw/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "ABP NEWS TV LIVE: Winter Session | UP Election 2027 | Akhilesh Yadav | Rahul Gandhi | US-Cuba War",
    streamer: "ABP NEWS",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 2388,
    url: "https://www.youtube.com/watch?v=nyd-xznCpJc",
    thumbnailUrl: "https://i.ytimg.com/vi/nyd-xznCpJc/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Bloomberg Business News Live",
    streamer: "Bloomberg Television",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 2114,
    url: "https://www.youtube.com/watch?v=QB5BNdBFujE",
    thumbnailUrl: "https://i.ytimg.com/vi/QB5BNdBFujE/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "TV9 Bharatvarsh LIVE: US Attack on Cuba | Sheikh Hasina | UP Election 2027 | PM Modi | Hindi News",
    streamer: "TV9 Bharatvarsh",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 2019,
    url: "https://www.youtube.com/watch?v=nSpwwcHVp80",
    thumbnailUrl: "https://i.ytimg.com/vi/nSpwwcHVp80/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDD34News18 India LIVE TV : Parliament Winter Session | PM Modi | Heavy Snowfall | UP Election 2027",
    streamer: "News18 India",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 1452,
    url: "https://www.youtube.com/watch?v=Io-G_aiF8HA",
    thumbnailUrl: "https://i.ytimg.com/vi/Io-G_aiF8HA/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDC80ROYAL PASS CUSTOM ROOM BGMI AIR\uD83E\uDD76| BGMI LIVE \u202A\u202A@LoLzZzGaming\uD83D\uDD34\u200B",
    streamer: "Mayur Gaming React",
    category: "BGMI",
    kind: "Games",
    language: "Hindi",
    viewers: 1226,
    url: "https://www.youtube.com/watch?v=1Cp_CMmfPyY",
    thumbnailUrl: "https://i.ytimg.com/vi/1Cp_CMmfPyY/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Relaxing Jazz Piano Radio - Slow Jazz Music - 24/7 Live Stream - Music For Work & Study",
    streamer: "Cafe Music BGM channel",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 847,
    url: "https://www.youtube.com/watch?v=Dx5qFachd3A",
    thumbnailUrl: "https://i.ytimg.com/vi/Dx5qFachd3A/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDD34 NB vs CS | Northern Brave vs Central Stags | 6th T20 | Live Score & Fan Commentary.",
    streamer: "baljit SPORTS",
    category: "Cricket",
    kind: "Sports",
    language: "Hindi",
    viewers: 719,
    url: "https://www.youtube.com/watch?v=uTPDsGTNGR0",
    thumbnailUrl: "https://i.ytimg.com/vi/uTPDsGTNGR0/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "jazz lofi radio \uD83C\uDFB7 beats to chill/study to",
    streamer: "Lofi Girl",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 683,
    url: "https://www.youtube.com/watch?v=E2vONfzoyRI",
    thumbnailUrl: "https://i.ytimg.com/vi/E2vONfzoyRI/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83C\uDF3FFREE FIRE LIVE\uD83C\uDF3FPLAYING BR-RANKED\uD83D\uDE0EPHONE SPEED GAME PLAY \uD83C\uDFAE\uD83C\uDFAF ON LIVE - GARENA FREE FIRE",
    streamer: "Gw Shooter ",
    category: "Free Fire",
    kind: "Games",
    language: "Hindi",
    viewers: 582,
    url: "https://www.youtube.com/watch?v=_w5nfx3R9f4",
    thumbnailUrl: "https://i.ytimg.com/vi/_w5nfx3R9f4/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "lets play together yooo | JD Mehra Free Fire Live #freefire #freefireemax #shorts#gta6",
    streamer: "JD MEHRA GAMING",
    category: "Free Fire",
    kind: "Games",
    language: "Hindi",
    viewers: 300,
    url: "https://www.youtube.com/watch?v=IDVbX9D8mPs",
    thumbnailUrl: "https://i.ytimg.com/vi/IDVbX9D8mPs/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDD34 Cozy Lofi Room Radio \uD83C\uDFA7 Chill Lofi Beats to Study, Work & Relax",
    streamer: "Lofi All Day",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 284,
    url: "https://www.youtube.com/watch?v=7oHxpusmRfU",
    thumbnailUrl: "https://i.ytimg.com/vi/7oHxpusmRfU/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Bloomberg Live: Business, Finance, Earnings & Investment News | Watch 7AM - 6PM ET Weekdays",
    streamer: "Bloomberg Podcasts",
    category: "Podcast",
    kind: "Podcast",
    language: "Hindi",
    viewers: 257,
    url: "https://www.youtube.com/watch?v=f39oHo6vFLg",
    thumbnailUrl: "https://i.ytimg.com/vi/f39oHo6vFLg/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Coffee Shop Radio  - 24/7 Chill Lo-Fi & Jazzy Beats",
    streamer: "STEEZYASFUCK",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 193,
    url: "https://www.youtube.com/watch?v=blAFxjhg62k",
    thumbnailUrl: "https://i.ytimg.com/vi/blAFxjhg62k/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "Stock Market Updates Live | Share Market LIVE | IPO News | Best Stock To Buy |  Business News LIVE",
    streamer: "ET Now Swadesh",
    category: "News",
    kind: "News",
    language: "Hindi",
    viewers: 176,
    url: "https://www.youtube.com/watch?v=F2GCud8rZSY",
    thumbnailUrl: "https://i.ytimg.com/vi/F2GCud8rZSY/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "\uD83D\uDD34 FREE FIRE LIVE WITH RICHA & SUBSCRIBERS \uD83D\uDE0E #Richa777 #shortsfeed #shorts",
    streamer: "Richa777",
    category: "Free Fire",
    kind: "Games",
    language: "Hindi",
    viewers: 126,
    url: "https://www.youtube.com/watch?v=FS2dhogDYr4",
    thumbnailUrl: "https://i.ytimg.com/vi/FS2dhogDYr4/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "sad lofi radio \u2614 beats for rainy days",
    streamer: "Lofi Girl",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 117,
    url: "https://www.youtube.com/watch?v=CwPCy1GLS38",
    thumbnailUrl: "https://i.ytimg.com/vi/CwPCy1GLS38/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "BGMI LIVE \uD83D\uDD34| SOLO 43 KILLS DONE | #bgmi #bgmilive #shortslive",
    streamer: "Helaa YT",
    category: "BGMI",
    kind: "Games",
    language: "Hindi",
    viewers: 105,
    url: "https://www.youtube.com/watch?v=ykiWbrWXVes",
    thumbnailUrl: "https://i.ytimg.com/vi/ykiWbrWXVes/hqdefault.jpg",
    startedAtSec: null
  },
  {
    platform: "youtube",
    title: "summer lofi radio \u2600\uFE0F music to put you in a better mood",
    streamer: "Lofi Girl",
    category: "Music",
    kind: "Music",
    language: "English",
    viewers: 92,
    url: "https://www.youtube.com/watch?v=0muHFBSiybw",
    thumbnailUrl: "https://i.ytimg.com/vi/0muHFBSiybw/hqdefault.jpg",
    startedAtSec: null
  }
];
var EDGE_VOICES = {
  hi: { male: "hi-IN-MadhurNeural", female: "hi-IN-SwaraNeural" },
  en: { male: "en-IN-PrabhatNeural", female: "en-IN-NeerjaNeural" }
};
function dubLineHash(lang, gender, text) {
  return createHash("sha256").update(`${lang}|${gender}|${text}`, "utf8").digest("hex");
}
function findPhoneTtsLine(cacheDir, deviceId, lang, gender, text) {
  if (!deviceId || !/^[A-Za-z0-9-]{8,80}$/.test(deviceId))
    return null;
  const hash = dubLineHash(lang, gender, text);
  for (const ext of ["wav", "mp3"]) {
    const p = join(cacheDir, "phone-tts", deviceId, `${hash}.${ext}`);
    try {
      if (existsSync(p) && statSync(p).size >= 512)
        return p;
    } catch {}
  }
  return null;
}
function phoneTtsIndex(cacheDir, deviceId) {
  const index = new Map;
  if (!deviceId || !/^[A-Za-z0-9-]{8,80}$/.test(deviceId))
    return index;
  const dir = join(cacheDir, "phone-tts", deviceId);
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    return index;
  }
  for (const ext of ["mp3", "wav"]) {
    for (const name of names) {
      if (!name.endsWith(`.${ext}`))
        continue;
      const hash = name.slice(0, -4);
      if (!/^[a-f0-9]{64}$/.test(hash))
        continue;
      const p = join(dir, name);
      try {
        if (statSync(p).size >= 512)
          index.set(hash, p);
      } catch {}
    }
  }
  return index;
}
function chunkTtsText(text, max = 180) {
  const chunks = [];
  let rest = text.trim();
  while (rest.length > max) {
    const window = rest.slice(0, max + 1);
    let cut = Math.max(window.lastIndexOf(". "), window.lastIndexOf("\u0964 "), window.lastIndexOf("! "), window.lastIndexOf("? "), window.lastIndexOf(", "));
    if (cut < max * 0.4)
      cut = window.lastIndexOf(" ");
    if (cut <= 0)
      cut = max;
    else
      cut += 1;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest)
    chunks.push(rest);
  return chunks.filter(Boolean);
}
function looksLikeMp3(bytes) {
  if (bytes.length < 512)
    return false;
  if (bytes.toString("ascii", 0, 3) === "ID3")
    return true;
  return bytes[0] === 255 && (bytes[1] & 224) === 224 && (bytes[1] & 6) !== 0;
}
async function gttsLineOnce(text, lang, out) {
  if (process.env.CLIPKARO_GTTS_DISABLED === "1")
    return "gTTS disabled (CLIPKARO_GTTS_DISABLED=1)";
  const fetched = await Promise.all(chunkTtsText(text).map(async (chunk) => {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob` + `&tl=${lang}&q=${encodeURIComponent(chunk)}`;
    let res;
    try {
      res = await fetch(url, {
        headers: {
          "user-agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " + "(KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
          referer: "https://translate.google.com/"
        },
        signal: AbortSignal.timeout(7000)
      });
    } catch (e) {
      return `gTTS fetch failed: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (!res.ok)
      return `gTTS HTTP ${res.status}`;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!looksLikeMp3(bytes))
      return `gTTS returned non-audio (${bytes.length}B)`;
    return bytes;
  }));
  const bad = fetched.find((f) => typeof f === "string");
  if (bad)
    return bad;
  const parts = fetched;
  if (parts.length === 0)
    return "gTTS produced no audio";
  writeFileSync(out, Buffer.concat(parts));
  return null;
}
async function edgeLineOnce(text, lang, neuralVoice, speedPct, out) {
  const res = await run(process.env.CLIPKARO_TTS_BIN ?? "/opt/hatch/bin/tts", [
    "speak",
    "--output",
    out,
    "--voice",
    neuralVoice,
    "--language",
    lang,
    "--speed",
    String(speedPct),
    "--timeout-secs",
    "12",
    "--text",
    text
  ], { timeoutMs: 28000 });
  if (res.code === 0 && existsSync(out) && statSync(out).size >= 512)
    return null;
  return res.stderr.trim().split(`
`).filter(Boolean).pop()?.slice(0, 160) ?? `edge-tts exit ${res.code}`;
}
async function synthDubLine(opts) {
  const phone = opts.phonePath !== undefined ? opts.phonePath : findPhoneTtsLine(opts.cacheDir, opts.deviceId, opts.lang, opts.gender, opts.text);
  if (phone)
    return { path: phone };
  const speakText = opts.text.startsWith("-") ? ` ${opts.text}` : opts.text;
  const errors = [];
  const gtts1 = await gttsLineOnce(speakText, opts.lang, opts.out);
  if (!gtts1)
    return { path: opts.out };
  errors.push(gtts1);
  const primary = EDGE_VOICES[opts.lang][opts.gender];
  const edgeErr = await edgeLineOnce(speakText, opts.lang, primary, opts.speedPct, opts.out);
  if (!edgeErr)
    return { path: opts.out };
  errors.push(`edge ${primary}: ${edgeErr}`);
  const gtts2 = await gttsLineOnce(speakText, opts.lang, opts.out);
  if (!gtts2)
    return { path: opts.out };
  errors.push(gtts2);
  return { error: errors.join(" | ").slice(0, 400) };
}
var GUARD_CONS = {
  "\u0915": "k",
  "\u0916": "kh",
  "\u0917": "g",
  "\u0918": "gh",
  "\u0919": "ng",
  "\u091A": "ch",
  "\u091B": "chh",
  "\u091C": "j",
  "\u091D": "jh",
  "\u091E": "ny",
  "\u091F": "t",
  "\u0920": "th",
  "\u0921": "d",
  "\u0922": "dh",
  "\u0923": "n",
  "\u0924": "t",
  "\u0925": "th",
  "\u0926": "d",
  "\u0927": "dh",
  "\u0928": "n",
  "\u092A": "p",
  "\u092B": "ph",
  "\u092C": "b",
  "\u092D": "bh",
  "\u092E": "m",
  "\u092F": "y",
  "\u0930": "r",
  "\u0932": "l",
  "\u0935": "v",
  "\u0936": "sh",
  "\u0937": "sh",
  "\u0938": "s",
  "\u0939": "h",
  "\u0915\u093C": "q",
  "\u0916\u093C": "kh",
  "\u0917\u093C": "g",
  "\u091C\u093C": "z",
  "\u0921\u093C": "d",
  "\u0922\u093C": "dh",
  "\u092B\u093C": "f"
};
var GUARD_VOWEL = {
  "\u0905": "a",
  "\u0906": "aa",
  "\u0907": "i",
  "\u0908": "ee",
  "\u0909": "u",
  "\u090A": "oo",
  "\u090B": "ri",
  "\u090F": "e",
  "\u0910": "ai",
  "\u0913": "o",
  "\u0914": "au",
  "\u0911": "o"
};
var GUARD_MATRA = {
  "\u093E": "aa",
  "\u093F": "i",
  "\u0940": "ee",
  "\u0941": "u",
  "\u0942": "oo",
  "\u0943": "ri",
  "\u0947": "e",
  "\u0948": "ai",
  "\u094B": "o",
  "\u094C": "au",
  "\u0949": "o",
  "\u0945": "e"
};
var GUARD_OVERRIDES = {
  "\u0939\u0948": "hai",
  "\u0939\u0948\u0902": "hain",
  "\u0928\u0939\u0940\u0902": "nahi",
  "\u092E\u0948\u0902": "main",
  "\u092E\u0947\u0902": "mein",
  "\u092D\u093E\u0908": "bhai",
  "\u092F\u093E\u0930": "yaar",
  "\u0935\u093E\u0932\u093E": "wala",
  "\u0935\u093E\u0932\u0940": "wali",
  "\u0915\u094D\u092F\u093E": "kya",
  "\u0915\u094D\u092F\u094B\u0902": "kyun",
  "\u0905\u091A\u094D\u091B\u093E": "accha",
  "\u0920\u0940\u0915": "theek",
  "\u092C\u0939\u0941\u0924": "bahut",
  "\u0938\u0940\u0928": "scene",
  "\u092E\u0941\u091D\u0947": "mujhe",
  "\u092F\u0947": "ye",
  "\u0935\u094B": "wo",
  "\u0914\u0930": "aur",
  "\u092D\u0940": "bhi",
  "\u0924\u094B": "toh",
  "\u091C\u0932\u094D\u0926\u0940": "jaldi"
};
function guardDevaToRoman(text) {
  return text.replace(/[\u0900-\u097F]+/g, (run) => {
    if (GUARD_OVERRIDES[run])
      return GUARD_OVERRIDES[run];
    const chars = [...run];
    const ak = [];
    for (let i = 0;i < chars.length; i++) {
      const ch = chars[i];
      if (GUARD_VOWEL[ch]) {
        ak.push({ roman: GUARD_VOWEL[ch], schwa: false, cons: false });
        continue;
      }
      let cons = ch;
      if (chars[i + 1] === "\u093C") {
        cons = ch + "\u093C";
        i += 1;
      }
      const base = GUARD_CONS[cons] ?? GUARD_CONS[ch];
      if (base === undefined) {
        if (ch === "\u0902" || ch === "\u0901") {
          const prev = ak[ak.length - 1];
          if (prev)
            prev.roman += "n";
        } else if (ch === "\u0903") {
          const prev = ak[ak.length - 1];
          if (prev)
            prev.roman += "h";
        } else if (ch === "\u0964" || ch === "\u0965")
          ak.push({ roman: ".", schwa: false, cons: false });
        else if (/[\u0966-\u096F]/.test(ch))
          ak.push({ roman: String("\u0966\u0967\u0968\u0969\u096A\u096B\u096C\u096D\u096E\u096F".indexOf(ch)), schwa: false, cons: false });
        continue;
      }
      const next = chars[i + 1];
      if (next === "\u094D") {
        ak.push({ roman: base, schwa: false, cons: true });
        i += 1;
        continue;
      }
      if (next && GUARD_MATRA[next]) {
        let roman = base + GUARD_MATRA[next];
        i += 1;
        if (chars[i + 1] === "\u0902" || chars[i + 1] === "\u0901") {
          roman += "n";
          i += 1;
        }
        ak.push({ roman, schwa: false, cons: true });
        continue;
      }
      if (next === "\u0902" || next === "\u0901") {
        ak.push({ roman: base + "an", schwa: false, cons: true });
        i += 1;
        continue;
      }
      ak.push({ roman: base + "a", schwa: true, cons: true });
    }
    for (let k = 0;k < ak.length; k++) {
      const a = ak[k];
      if (!a.schwa)
        continue;
      const nextA = ak[k + 1];
      if (k === ak.length - 1) {
        if (ak.length > 1)
          a.roman = a.roman.slice(0, -1);
      } else if (k > 0 && nextA && nextA.cons && !nextA.schwa && /[aeiou]$/.test(nextA.roman)) {
        a.roman = a.roman.slice(0, -1);
      }
    }
    let roman = ak.map((a) => a.roman).join("");
    if (roman.length > 3)
      roman = roman.replace(/(aa|ee|oo)$/, (m) => m[0]);
    return roman;
  });
}
function guardCaptionText(text, captionLang) {
  if (captionLang === "hinglish" || captionLang === "english")
    return guardDevaToRoman(text).replace(/\s+/g, " ").trim();
  if (captionLang === "hindi") {
    return text.split(/(\s+)/).filter((tok) => {
      if (!/[A-Za-z]/.test(tok))
        return true;
      const w = tok.replace(/[^A-Za-z]/g, "");
      return /^[A-Z]{2,}$/.test(w) || /^[A-Z][a-z]+$/.test(w);
    }).join("").replace(/\s+/g, " ").trim();
  }
  return text;
}
var handlers = definePrivilegedHandlers(clipEngine, {
  async analyzeSource(args) {
    const empty = {
      ok: false,
      error: null,
      title: null,
      uploader: null,
      durationSec: null,
      isLive: false,
      thumbnailUrl: null,
      heatmap: [],
      chapters: [],
      cues: [],
      captionLang: null,
      streamUrls: [],
      dataUrls: [],
      previewUrls: [],
      liveEdgeSq: null,
      liveSegDur: null,
      viewers: null,
      startedAtSec: null
    };
    try {
      const vid = youtubeVideoId(args.url);
      if (args.captionsOnly && vid) {
        const fromPhone = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
        const phoneSegment = hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId);
        if (fromPhone.cues.length > 0)
          return {
            ...empty,
            ok: true,
            cues: fromPhone.cues,
            captionLang: fromPhone.lang,
            phoneSegment,
            thumbnailUrl: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`
          };
        const fast = await fastWatchInfo(args.url, 6000);
        const fromWatch = await withTimeout(cuesFromWatchInfo(fast, args.captionLang), 4000, { cues: [], lang: null });
        return {
          ...empty,
          ok: fromWatch.cues.length > 0,
          error: fromWatch.cues.length > 0 ? null : "No caption track could be read for this video.",
          title: fast?.title ?? null,
          uploader: fast?.uploader ?? null,
          durationSec: fast?.durationSec ?? null,
          isLive: fast?.isLive ?? false,
          thumbnailUrl: fast?.thumbnailUrl ?? `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          heatmap: fast?.heatmap ?? [],
          cues: fromWatch.cues,
          captionLang: fromWatch.lang,
          viewers: fast?.viewers ?? null,
          phoneSegment
        };
      }
      const phoneFast = !!vid && hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId);
      const ytdlp = phoneFast ? [] : await ensureYtDlp(args.cacheDir);
      if (vid) {
        const [fast, streamUrls, dataUrls, previewUrls] = await Promise.all([
          fastWatchInfo(args.url, 6000),
          phoneFast ? Promise.resolve([]) : resolveStreamUrls(ytdlp, args.cacheDir, args.url, args.quality, false),
          phoneFast || args.quality === "data" ? Promise.resolve([]) : resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false),
          phoneFast ? Promise.resolve([]) : resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false)
        ]);
        if (phoneFast)
          console.log("[analyzeSource] phone segment: yt-dlp skipped");
        let cues = [];
        let captionLang = null;
        if (args.captionsOn !== false) {
          const fromPhone = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
          cues = fromPhone.cues;
          captionLang = fromPhone.lang;
          if (cues.length > 0)
            console.log(`[analyzeSource] phone captions n=${cues.length}`);
          if (cues.length === 0) {
            const fromWatch = await withTimeout(cuesFromWatchInfo(fast, args.captionLang), 3000, { cues: [], lang: null });
            cues = fromWatch.cues;
            captionLang = fromWatch.lang;
          }
          if (cues.length === 0 && streamUrls.length > 0) {
            const subs = await slimSubs(ytdlp, args.cacheDir, args.url);
            const fromSubs = await withTimeout(fetchCues(subs, args.captionLang), 5000, { cues: [], lang: null });
            cues = fromSubs.cues;
            captionLang = fromSubs.lang;
          }
        }
        const base = {
          ...empty,
          title: fast?.title ?? null,
          uploader: fast?.uploader ?? null,
          durationSec: fast?.durationSec ?? null,
          isLive: fast?.isLive ?? false,
          thumbnailUrl: fast?.thumbnailUrl ?? `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          heatmap: fast?.heatmap ?? [],
          cues,
          captionLang,
          streamUrls: streamUrls.length ? streamUrls : dataUrls.length ? dataUrls : phoneFast ? [`phone://${vid}`] : [],
          dataUrls: dataUrls.length ? dataUrls : streamUrls,
          previewUrls,
          viewers: fast?.viewers ?? null,
          phoneSegment: phoneFast
        };
        if (base.streamUrls.length === 0) {
          return {
            ...base,
            ok: false,
            error: "YouTube is blocking video download from this server right now, so this link cannot be clipped here. Upload the video from your phone instead, or tap Retry in a few minutes."
          };
        }
        let liveEdgeSq = null;
        let liveSegDur = null;
        if (base.isLive && streamUrls[0]) {
          const manifest = await fetchLiveManifest(streamUrls[0]);
          if (manifest) {
            liveEdgeSq = manifest.edgeSq;
            liveSegDur = manifest.segDur;
          }
        }
        return { ...base, ok: true, error: null, liveEdgeSq, liveSegDur };
      }
      const { info, error, streamUrls, dataUrls, previewUrls } = await nonYtInfo(ytdlp, args.cacheDir, args.url, args.quality);
      if (!info)
        return { ...empty, error };
      const isLive = info.is_live === true || info.live_status === "is_live";
      let startedAtSec = typeof info.release_timestamp === "number" ? info.release_timestamp : typeof info.timestamp === "number" ? info.timestamp : null;
      const liveMeta = isLive ? await enrichLiveMeta(args.url) : null;
      if (liveMeta?.startedAtSec)
        startedAtSec = liveMeta.startedAtSec;
      const durationSec = typeof info.duration === "number" ? info.duration : isLive && startedAtSec ? Math.max(0, Math.floor(Date.now() / 1000) - startedAtSec) : null;
      return {
        ...empty,
        ok: streamUrls.length > 0,
        error: streamUrls.length > 0 ? null : "The stream could not be downloaded from this server right now. Upload the video from your phone, or tap Retry in a few minutes.",
        title: liveMeta?.title ?? (typeof info.title === "string" ? info.title : null),
        uploader: typeof info.uploader === "string" ? info.uploader : typeof info.channel === "string" ? info.channel : null,
        durationSec,
        isLive,
        thumbnailUrl: liveMeta?.thumbnailUrl ?? (typeof info.thumbnail === "string" ? info.thumbnail : null),
        streamUrls,
        dataUrls: dataUrls.length ? dataUrls : streamUrls,
        previewUrls,
        viewers: liveMeta?.viewers ?? (typeof info.concurrent_view_count === "number" ? info.concurrent_view_count : null),
        startedAtSec
      };
    } catch (e) {
      return {
        ...empty,
        error: e instanceof Error ? e.message : "Could not read this link."
      };
    }
  },
  async fetchSegment(args) {
    const fail = (error) => ({
      ok: false,
      error,
      path: null,
      sizeBytes: 0,
      width: 0,
      height: 0,
      durationSec: 0,
      fromCache: false
    });
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.fileName);
      const wantDur = args.endSec - args.startSec;
      if (existsSync(outPath)) {
        const cached = await probe(outPath);
        if (cached && cached.durationSec >= wantDur - 2) {
          return {
            ok: true,
            error: null,
            path: outPath,
            sizeBytes: statSync(outPath).size,
            width: cached.width,
            height: cached.height,
            durationSec: cached.durationSec,
            fromCache: true
          };
        }
      }
      const phone = findPhoneSegment(args.cacheDir, youtubeVideoId(args.url), args.startSec, args.endSec);
      if (phone) {
        const mux = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          String(phone.offsetSec),
          "-t",
          String(wantDur),
          "-i",
          phone.videoPath,
          ...phone.audioPath ? ["-ss", String(phone.audioOffsetSec), "-t", String(wantDur), "-i", phone.audioPath] : [],
          "-map",
          "0:v:0",
          "-map",
          phone.audioPath ? "1:a:0" : "0:a?",
          "-c",
          "copy",
          "-avoid_negative_ts",
          "make_zero",
          "-movflags",
          "+faststart",
          "-y",
          outPath
        ], { timeoutMs: 30000 });
        const probed = mux.code === 0 ? await probe(outPath) : null;
        if (probed && probed.durationSec >= Math.min(3, wantDur - 2)) {
          console.log(`[fetchSegment] phone ${Date.now() - started}ms`);
          return {
            ok: true,
            error: null,
            path: outPath,
            sizeBytes: statSync(outPath).size,
            width: probed.width,
            height: probed.height,
            durationSec: probed.durationSec,
            fromCache: true
          };
        }
      }
      const ytdlp = await ensureYtDlp(args.cacheDir);
      const quality = args.quality === "hd" ? "hd" : "fast";
      const urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, quality, false);
      if (urls.length === 0) {
        return fail("YouTube is blocking video download from this server right now, so this segment cannot be fetched. Upload the video from your phone instead, or tap Retry in a few minutes.");
      }
      const dl = await downloadChunkToFile(urls, args.startSec, args.endSec, args.cacheDir, args.fileName);
      if (!dl.ok || !dl.path) {
        return fail(dl.error ?? "Segment download failed. Upload the video from your phone, or tap Retry.");
      }
      let finalPath = dl.path;
      if (dl.audioPath) {
        const mux = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-i",
          dl.path,
          "-i",
          dl.audioPath,
          "-map",
          "0:v:0",
          "-map",
          "1:a:0",
          "-c",
          "copy",
          "-avoid_negative_ts",
          "make_zero",
          "-movflags",
          "+faststart",
          "-y",
          outPath
        ], { timeoutMs: 20000 });
        if (mux.code === 0 && existsSync(outPath))
          finalPath = outPath;
      }
      const probed = await probe(finalPath);
      if (!probed || probed.durationSec < Math.min(3, wantDur - 2)) {
        return fail("The downloaded segment was empty. The link may be blocked right now. Upload the video from your phone, or tap Retry.");
      }
      console.log(`[fetchSegment] ok ${Date.now() - started}ms`);
      return {
        ok: true,
        error: null,
        path: finalPath,
        sizeBytes: statSync(finalPath).size,
        width: probed.width,
        height: probed.height,
        durationSec: probed.durationSec,
        fromCache: false
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Segment download failed.");
    }
  },
  async saveUpload(args) {
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.fileName);
      const bytes = Buffer.from(args.base64, "base64");
      writeFileSync(outPath, bytes);
      const probed = await probe(outPath);
      if (!probed) {
        return {
          ok: false,
          error: "This file does not look like a playable video.",
          path: null,
          sizeBytes: statSync(outPath).size,
          width: 0,
          height: 0,
          durationSec: 0
        };
      }
      return {
        ok: true,
        error: null,
        path: outPath,
        sizeBytes: statSync(outPath).size,
        width: probed.width,
        height: probed.height,
        durationSec: probed.durationSec
      };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Upload could not be saved.",
        path: null,
        sizeBytes: 0,
        width: 0,
        height: 0,
        durationSec: 0
      };
    }
  },
  async renderClip(args) {
    const started = Date.now();
    const fail = (error) => ({
      ok: false,
      error,
      base64: null,
      posterBase64: null,
      sizeBytes: 0,
      width: 0,
      height: 0,
      durationSec: 0,
      renderMs: Date.now() - started,
      path: null,
      hasAudio: false,
      audioMeanDb: null
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      let segmentPath = args.segmentPath;
      let audioPath = null;
      let audioOffsetSec = 0;
      let liveOffsetSec = null;
      const phoneUrl = args.urls.find((u) => u.startsWith("phone://"));
      const phone = !args.isLive ? findPhoneSegment(args.cacheDir, phoneUrl ? youtubeVideoId(phoneUrl) : null, args.chunkStartSec, args.chunkEndSec, args.deviceId) : null;
      let phoneVideoOnly = false;
      if (phone) {
        segmentPath = phone.videoPath;
        audioPath = phone.audioPath;
        audioOffsetSec = phone.audioOffsetSec;
        liveOffsetSec = phone.offsetSec;
        phoneVideoOnly = !phone.audioPath && !phone.muxed;
        console.log(`[renderClip] phone segment h=${phone.height} offset=${phone.offsetSec.toFixed(2)} audio=${phone.audioPath ? "separate" : phone.muxed ? "muxed" : "MISSING"}`);
      } else if (args.isLive && args.segmentPath && existsSync(args.segmentPath)) {
        segmentPath = args.segmentPath;
        liveOffsetSec = Math.max(0, args.offsetSec);
      } else if (args.isLive && args.urls.length > 0) {
        const dl = await downloadLiveChunk(args.urls[0], args.liveEdgeSq, args.liveSegDur, args.liveBackSec, args.clipDurationSec, args.progressOffsetSec, args.durationSec, args.cacheDir, `live-chunk-${Date.now()}.mp4`);
        if (!dl.ok || !dl.path)
          return fail(dl.error ?? "Live capture failed.");
        segmentPath = dl.path;
        liveOffsetSec = dl.offsetSec;
      } else if (args.urls.some((u) => !u.startsWith("phone://"))) {
        const dl = await downloadChunkToFile(args.urls.filter((u) => !u.startsWith("phone://")), args.chunkStartSec, args.chunkEndSec, args.cacheDir, `chunk-${Date.now()}.mp4`);
        if (!dl.ok || !dl.path)
          return fail(`${dl.error ?? "Segment download failed."} [${dl.debug ?? ""}]`);
        segmentPath = dl.path;
        audioPath = dl.audioPath;
        audioOffsetSec = dl.audioOffsetSec;
        liveOffsetSec = dl.offsetSec;
      } else if (args.segmentBase64) {
        segmentPath = join(args.cacheDir, `segment-${Date.now()}.mp4`);
        writeFileSync(segmentPath, Buffer.from(args.segmentBase64, "base64"));
      }
      if (!existsSync(segmentPath))
        return fail(phoneUrl ? "The video segment has not arrived from your phone yet. Keep the app open and tap Retry." : "The cached source segment is missing. Tap Retry to download it again.");
      const src = await probe(segmentPath);
      if (!src)
        return fail("The source segment could not be read. Tap Retry.");
      const W = args.quality === "hd" ? 1080 : 720;
      const H = args.quality === "hd" ? 1920 : 1280;
      const ls = parseLayoutSettings(args.layoutSettings);
      const cs = parseCaptionSettings(args.captionSettings, args.captionTemplate);
      let filter = buildLayoutFilter(args.layout, ls, src.width, src.height, W, H);
      if (args.punchZoom) {
        const z = `(1+0.12*min((t+${args.progressOffsetSec.toFixed(2)})/${Math.max(1, args.progressTotalSec).toFixed(2)},1))`;
        filter += `,scale=w='trunc(${W}*${z}/2)*2':h='trunc(${H}*${z}/2)*2':eval=frame:flags=fast_bilinear,crop=${W}:${H},setsar=1`;
      }
      filter += ",format=yuv420p";
      const extras = [];
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const captionLang = args.captionLang === "english" || args.captionLang === "hindi" || args.captionLang === "hinglish" ? args.captionLang : "auto";
      let renderCues = args.cues;
      if (args.captionsOn && renderCues.length === 0 && !args.noCaptionFallback && captionLang === "auto" && phoneUrl) {
        const fromPhone = readPhoneCaptions(args.cacheDir, youtubeVideoId(phoneUrl), args.deviceId).cues;
        renderCues = fromPhone.filter((c) => c.end > args.chunkStartSec && c.start < args.chunkEndSec).map((c) => ({
          start: Math.max(0, c.start - args.chunkStartSec),
          end: Math.min(args.durationSec, c.end - args.chunkStartSec),
          text: c.text
        })).filter((c) => c.end > c.start + 0.05);
        if (renderCues.length > 0)
          console.log(`[renderClip] phone captions fallback n=${renderCues.length}`);
      }
      if (args.captionsOn && renderCues.length > 0) {
        renderCues = renderCues.map((c) => ({ ...c, text: guardCaptionText(c.text, captionLang) })).filter((c) => c.text.length > 0);
      }
      if (args.captionsOn && renderCues.length > 0) {
        const assPath = join(args.cacheDir, `cap-${stamp}.ass`);
        writeFileSync(assPath, buildAss(renderCues, args.captionTemplate, cs, W, H, args.durationSec));
        extras.push(`ass=${assPath.replace(/:/g, "\\:")}`);
      } else if (args.captionsOn) {
        console.log("[renderClip] captions on but no cues available");
      }
      const hook = args.hook.trim();
      const hookHs = args.hookTemplate ? parseCaptionSettings(args.hookSettings ?? "{}", args.hookTemplate) : null;
      const hookSecs = Math.min(8, Math.max(1, hookHs?.seconds ?? 3));
      if (hook && args.hookTemplate && hookHs && args.progressOffsetSec < hookSecs) {
        const hs = hookHs;
        const hookAssPath = join(args.cacheDir, `hook-${stamp}.ass`);
        const hookFontSize = hook.length > 44 ? Math.min(hs.fontSize, 46) : hook.length > 28 ? Math.min(hs.fontSize, 54) : hs.fontSize;
        writeFileSync(hookAssPath, buildAss([{ start: 0, end: Math.max(0.4, Math.min(hookSecs - args.progressOffsetSec, args.durationSec)), text: hook }], args.hookTemplate, {
          ...hs,
          wordsPerLine: Math.round(clamp(hs.wordsPerLine || 5, 1, 7)),
          fontSize: hookFontSize,
          position: hs.position === "custom" || hs.position === "top" || hs.position === "middle" || hs.position === "bottom" ? hs.position : ls.hookPos === "middle" || ls.hookPos === "bottom" ? ls.hookPos : "top"
        }, W, H, Math.max(0.4, Math.min(hookSecs - args.progressOffsetSec, args.durationSec)), { multiline: true }));
        extras.push(`ass=${hookAssPath.replace(/:/g, "\\:")}`);
      } else if (hook && args.progressOffsetSec < hookSecs) {
        const hookPath = join(args.cacheDir, `hook-${stamp}.txt`);
        const fontSize = Math.round((args.hookStyle === "minimal" ? 44 : 58) * (W / 1080));
        writeFileSync(hookPath, wrapText(hook, args.hookStyle === "minimal" ? 26 : 20));
        const fontFile = hasDevanagari(hook) ? FONT_DEVANAGARI : FONT_BOLD;
        const inBanner = args.layout === "hook_banner";
        const yPos = inBanner || ls.hookPos === "top" ? inBanner ? `${Math.round(H * 0.045)}` : `${Math.round(H * 0.07)}` : ls.hookPos === "middle" ? "(h-text_h)/2" : `h-text_h-${Math.round(H * 0.22)}`;
        const box = args.hookStyle === "banner" && !inBanner ? `:box=1:boxcolor=black@0.55:boxborderw=${Math.round(18 * (W / 1080))}` : args.hookStyle === "lime" ? `:box=1:boxcolor=0x2F7CFF@0.95:boxborderw=${Math.round(18 * (W / 1080))}` : "";
        const color = "white";
        extras.push(`drawtext=fontfile=${fontFile}:textfile=${hookPath}:fontsize=${fontSize}:fontcolor=${color}:x=(w-text_w)/2:y=${yPos}:line_spacing=6${box}:shadowcolor=black@0.6:shadowx=2:shadowy=2:enable='between(t,0,${Math.max(0.5, hookSecs - args.progressOffsetSec)})'`);
      }
      if (args.layout === "square" && ls.textBar.trim()) {
        const barPath = join(args.cacheDir, `textbar-${stamp}.txt`);
        writeFileSync(barPath, ls.textBar.trim().slice(0, 60));
        const barY = Math.round(H * clamp(ls.split || 0.5, 0.3, 0.8) + H * 0.012);
        extras.push(`drawtext=fontfile=${hasDevanagari(ls.textBar) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${barPath}:fontsize=${Math.round(44 * (W / 1080))}:fontcolor=white:x=(w-text_w)/2:y=${barY}:shadowcolor=black@0.6:shadowx=2:shadowy=2`);
      }
      const watermark = args.watermark.trim();
      if (watermark) {
        const wmPath = join(args.cacheDir, `wm-${stamp}.txt`);
        writeFileSync(wmPath, watermark.slice(0, 40));
        extras.push(`drawtext=fontfile=${hasDevanagari(watermark) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${wmPath}:fontsize=${Math.round(34 * (W / 1080))}:fontcolor=white@0.85:x=(w-text_w)/2:y=h-text_h-${Math.round(H * 0.045)}:box=1:boxcolor=black@0.35:boxborderw=10`);
      }
      const baseFilter = extras.length ? `${filter},${extras.join(",")}` : filter;
      const videoFilter = args.progressBar ? `${baseFilter},split=2[pbBase][pbSrc];[pbSrc]crop=${W}:10:0:${H - 10},drawbox=x=0:y=0:w=${W}:h=10:color=0x2DD4BF:t=fill[pbStrip];[pbBase][pbStrip]overlay=x='-${W}+${W}*min((${args.progressOffsetSec.toFixed(2)}+t)/${Math.max(1, args.progressTotalSec).toFixed(2)},1)':y=${H - 10}[v]` : `${baseFilter}[v]`;
      const outPath = join(args.cacheDir, args.outName);
      const audioMode = args.audioMode === "hindi" || args.audioMode === "english" ? args.audioMode : "original";
      let dubPath = null;
      if (audioMode === "original" && (args.dubBase64 || args.dubUrl))
        console.log("[renderClip] audioMode=original: ignoring passed dub track");
      if (audioMode !== "original" && args.dubBase64) {
        dubPath = join(args.cacheDir, `dub-${stamp}.mp3`);
        writeFileSync(dubPath, Buffer.from(args.dubBase64, "base64"));
      } else if (audioMode !== "original" && args.dubUrl) {
        try {
          const dubRes = await fetch(args.dubUrl, {
            signal: AbortSignal.timeout(20000)
          });
          if (!dubRes.ok)
            throw new Error(`HTTP ${dubRes.status}`);
          dubPath = join(args.cacheDir, `dub-${stamp}.mp3`);
          writeFileSync(dubPath, Buffer.from(await dubRes.arrayBuffer()));
        } catch (e) {
          return fail(`The generated voice track could not be loaded for mixing (${e instanceof Error ? e.message : "fetch failed"}). Tap Retry \u2014 the voice itself is saved and will be reused.`);
        }
      }
      const origGain = Math.min(1.5, Math.max(0, args.origGain ?? 1));
      const voiceGain = audioMode === "original" ? 0 : Math.min(1.5, Math.max(0, args.voiceGain ?? 1));
      let audioSeekSec = Math.max(0, audioOffsetSec);
      let dubSeekSec = Math.max(0, args.dubOffsetSec ?? 0);
      const [audioProbe, dubProbe] = await Promise.all([
        audioPath ? probeAudio(audioPath).catch(() => null) : Promise.resolve(null),
        dubPath ? probeDuration(dubPath).catch(() => 0) : Promise.resolve(0)
      ]);
      if (audioPath && audioProbe && !audioProbe.hasAudio) {
        console.log("[renderClip] separate audio file has no audio stream; treating as missing");
        audioPath = null;
      } else if (audioPath && audioProbe && audioProbe.durationSec > 1 && audioSeekSec >= audioProbe.durationSec - 0.1) {
        audioSeekSec = Math.max(0, audioProbe.durationSec - args.durationSec);
        console.log(`[renderClip] audio offset clamped to ${audioSeekSec.toFixed(2)}s`);
      }
      if (dubPath && dubProbe > 1 && dubSeekSec >= dubProbe - 0.1)
        dubSeekSec = Math.max(0, dubProbe - args.durationSec);
      const origRef = audioPath ? "[1:a]" : src.hasAudio ? "[0:a]" : null;
      const soundExpected = origGain > 0 || dubPath !== null && voiceGain > 0;
      if (soundExpected && !origRef && !dubPath) {
        return fail(phoneVideoOnly || phoneUrl ? "The sound track has not arrived from your phone yet (only the video did). Keep the app open \u2014 it will fetch the sound and retry automatically." : "The source segment has no sound track, so the clip would be mute. Tap Retry to download it again.");
      }
      const dubIdx = 1 + (audioPath ? 1 : 0);
      const audioChains = [];
      const trim = `apad,atrim=0:${args.durationSec.toFixed(3)}`;
      if (origRef && !dubPath && !args.normalizeAudio) {
        audioChains.push(origGain === 1 ? `${origRef}${trim}[aout]` : `${origRef}volume=${origGain.toFixed(3)},${trim}[aout]`);
      } else {
        if (origRef) {
          audioChains.push(`${origRef}aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${args.normalizeAudio ? ",dynaudnorm=f=150:g=15:p=0.9" : ""}${origGain === 1 ? "" : `,volume=${origGain.toFixed(3)}`}[orig]`);
        }
        if (dubPath) {
          audioChains.push(`[${dubIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${voiceGain === 1 ? "" : `,volume=${voiceGain.toFixed(3)}`}[voice]`);
        }
        if (origRef && dubPath) {
          audioChains.push(`[orig][voice]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95,${trim}[aout]`);
        } else if (dubPath) {
          audioChains.push(`[voice]alimiter=limit=0.95,${trim}[aout]`);
        } else if (origRef) {
          audioChains.push(`[orig]${trim}[aout]`);
        }
      }
      const silentIdx = dubIdx + (dubPath ? 1 : 0);
      const ffArgs = [
        "-hide_banner",
        "-loglevel",
        "error",
        "-threads",
        "2",
        "-ss",
        String(Math.max(0, liveOffsetSec ?? args.offsetSec)),
        "-t",
        String(args.durationSec),
        "-i",
        segmentPath,
        ...audioPath ? [
          "-ss",
          String(audioSeekSec),
          "-t",
          String(args.durationSec),
          "-i",
          audioPath
        ] : [],
        ...dubPath ? [
          "-ss",
          String(dubSeekSec),
          "-t",
          String(args.durationSec),
          "-i",
          dubPath
        ] : [],
        ...audioChains.length === 0 ? [
          "-f",
          "lavfi",
          "-t",
          String(args.durationSec),
          "-i",
          "anullsrc=channel_layout=stereo:sample_rate=48000"
        ] : [],
        "-filter_complex",
        audioChains.length ? `${videoFilter};${audioChains.join(";")}` : videoFilter,
        "-map",
        "[v]",
        "-map",
        audioChains.length ? "[aout]" : `${silentIdx}:a`,
        "-threads",
        "2",
        "-filter_threads",
        "1",
        "-filter_complex_threads",
        "1",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        args.quality === "hd" ? "21" : args.quality === "data" ? "24" : "23",
        "-maxrate",
        args.quality === "hd" ? "7000k" : args.quality === "data" ? "1800k" : "3200k",
        "-bufsize",
        args.quality === "hd" ? "14000k" : args.quality === "data" ? "3600k" : "6400k",
        "-x264-params",
        "scenecut=0:keyint=150:min-keyint=150:ref=1:subme=0:trellis=0:weightp=0:aq-mode=0",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ac",
        "2",
        "-ar",
        "48000",
        "-movflags",
        "+faststart",
        "-y",
        outPath
      ];
      const res = await run("ffmpeg", ffArgs, { timeoutMs: 600000 });
      if (res.code !== 0 || !existsSync(outPath)) {
        return fail(`Render failed: ${res.stderr.trim().split(`
`).slice(-3).join(" | ").slice(0, 400) ?? "ffmpeg error"}`);
      }
      const bytes = args.returnBase64 ? readFileSync(outPath) : Buffer.alloc(0);
      let posterBase64 = null;
      if (args.wholeClip) {
        const posterPath = join(args.cacheDir, `poster-${stamp}.jpg`);
        const poster = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          "1",
          "-i",
          outPath,
          "-frames:v",
          "1",
          "-q:v",
          "4",
          "-y",
          posterPath
        ], { timeoutMs: 60000 });
        if (poster.code === 0 && existsSync(posterPath)) {
          posterBase64 = readFileSync(posterPath).toString("base64");
        }
      }
      const meanDb = await audioMeanDb(outPath, args.durationSec).catch(() => null);
      console.log(`[renderClip] done ${Date.now() - started}ms cues=${args.captionsOn ? renderCues.length : 0} captionLang=${captionLang} audioMode=${audioMode} audioMeanDb=${meanDb ?? "-inf"} origGain=${origGain} dub=${!!dubPath}`);
      if (soundExpected && meanDb === null) {
        return fail("The rendered clip came out silent, so it was not saved. Keep the app open \u2014 the sound will be fetched again and the clip retried automatically.");
      }
      return {
        ok: true,
        error: null,
        base64: args.returnBase64 ? bytes.toString("base64") : null,
        posterBase64,
        sizeBytes: statSync(outPath).size,
        width: W,
        height: H,
        durationSec: args.durationSec,
        renderMs: Date.now() - started,
        path: outPath,
        hasAudio: meanDb !== null || !soundExpected,
        audioMeanDb: meanDb,
        cuesUsed: args.captionsOn ? renderCues : []
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Render failed.");
    }
  },
  async dubVoice(args) {
    const started = Date.now();
    const fail = (error) => ({
      ok: false,
      error,
      base64: null,
      sizeBytes: 0,
      durationSec: 0,
      genMs: Date.now() - started,
      lineCount: 0,
      audioMeanDb: null
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const lines = args.lines.map((l) => ({
        start: Math.max(0, l.start),
        end: Math.max(l.start + 0.4, l.end),
        text: (args.lang === "en" ? guardDevaToRoman(l.text) : l.text).replace(/\s+/g, " ").trim().slice(0, 320)
      })).filter((l) => l.text.length > 0).sort((a, b) => a.start - b.start).slice(0, 40);
      if (lines.length === 0)
        return fail("No spoken lines were found in this clip, so no voice could be made.");
      const speedPct = Math.round(Math.min(1.2, Math.max(0.8, args.speed || 1)) * 100);
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const linePaths = lines.map(() => null);
      let firstError = null;
      const phoneIndex = phoneTtsIndex(args.cacheDir, args.deviceId);
      const uniqueTexts = [...new Set(lines.map((l) => l.text))];
      const pathByText = new Map;
      let next = 0;
      const worker = async () => {
        while (next < uniqueTexts.length && !firstError) {
          const i = next++;
          const text = uniqueTexts[i];
          const out = join(args.cacheDir, `dubline-${stamp}-${i}.mp3`);
          const res = await synthDubLine({
            cacheDir: args.cacheDir,
            deviceId: args.deviceId,
            lang: args.lang,
            gender: args.gender,
            speedPct,
            text,
            out,
            phonePath: phoneIndex.get(dubLineHash(args.lang, args.gender, text)) ?? null
          });
          if ("error" in res) {
            firstError = `The ${args.lang === "hi" ? "Hindi" : "English"} voice could not be generated for a line. ` + res.error;
            return;
          }
          pathByText.set(text, res.path);
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, uniqueTexts.length) }, worker));
      if (firstError)
        return fail(firstError);
      lines.forEach((line, i) => {
        linePaths[i] = pathByText.get(line.text);
      });
      const durationByPath = new Map;
      const durations = await Promise.all(linePaths.map((p) => {
        let d = durationByPath.get(p);
        if (!d) {
          d = probeDuration(p);
          durationByPath.set(p, d);
        }
        return d;
      }));
      const chains = [];
      lines.forEach((line, i) => {
        const window = Math.max(0.6, line.end - line.start);
        const nextStart = lines[i + 1]?.start ?? args.durationSec;
        const gap = Math.max(window, nextStart - line.start);
        const target = Math.min(gap, Math.max(window, window * 1.3));
        const tempo = Math.min(1.7, Math.max(0.85, (durations[i] || window) / target));
        const delayMs = Math.round(line.start * 1000);
        chains.push(`[${i}:a]aresample=48000,atempo=${tempo.toFixed(3)},adelay=${delayMs}|${delayMs}[l${i}]`);
      });
      const mixInputs = lines.map((_, i) => `[l${i}]`).join("");
      chains.push(`${mixInputs}amix=inputs=${lines.length}:duration=longest:dropout_transition=0:normalize=0,` + `dynaudnorm=f=150:g=15:p=0.9,alimiter=limit=0.95,` + `apad,atrim=0:${args.durationSec.toFixed(3)}[aout]`);
      const outPath = join(args.cacheDir, `dubtrack-${stamp}.mp3`);
      const ffArgs = [
        "-hide_banner",
        "-loglevel",
        "error",
        ...linePaths.flatMap((p) => ["-i", p]),
        "-filter_complex",
        chains.join(";"),
        "-map",
        "[aout]",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "96k",
        "-ac",
        "2",
        "-y",
        outPath
      ];
      const res = await run("ffmpeg", ffArgs, { timeoutMs: 120000 });
      if (res.code !== 0 || !existsSync(outPath)) {
        return fail(`The voice track could not be assembled: ${res.stderr.trim().split(`
`).slice(-2).join(" | ").slice(0, 300)}`);
      }
      const bytes = readFileSync(outPath);
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        sizeBytes: bytes.length,
        durationSec: args.durationSec,
        genMs: Date.now() - started,
        lineCount: lines.length,
        audioMeanDb: null
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Voice generation failed.");
    }
  },
  async downloadChunk(args) {
    const fail = (error) => ({
      ok: false,
      error,
      path: null,
      sizeBytes: 0,
      durationSec: 0,
      fromCache: false,
      base64: null
    });
    try {
      const res = await downloadChunkToFile(args.urls, args.startSec, args.endSec, args.cacheDir, args.fileName);
      if (!res.ok || !res.path)
        return fail(res.error ?? "Segment download failed.");
      return {
        ok: true,
        error: null,
        path: res.path,
        sizeBytes: statSync(res.path).size,
        durationSec: res.durationSec,
        fromCache: false,
        base64: readFileSync(res.path).toString("base64")
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Segment download failed.");
    }
  },
  async concatParts(args) {
    const fail = (error) => ({
      ok: false,
      error,
      base64: null,
      posterBase64: null,
      sizeBytes: 0,
      width: 0,
      height: 0,
      durationSec: 0
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.outName);
      if (args.final && (args.offset ?? 0) > 0 && existsSync(outPath) && statSync(outPath).size > (args.offset ?? 0)) {
        const bytes = readFileSync(outPath);
        const slice = args.length != null ? bytes.subarray(args.offset ?? 0, (args.offset ?? 0) + args.length) : bytes;
        return {
          ok: true,
          error: null,
          base64: slice.toString("base64"),
          posterBase64: null,
          sizeBytes: bytes.length,
          width: 0,
          height: 0,
          durationSec: 0
        };
      }
      const partPaths = [...args.paths];
      args.partsBase64.forEach((b64, i) => {
        const path = join(args.cacheDir, `concat-part-${Date.now()}-${i}.mp4`);
        writeFileSync(path, Buffer.from(b64, "base64"));
        partPaths[i] = path;
      });
      if (args.partUrls && args.partUrls.length > 0) {
        const fetched = await Promise.all(args.partUrls.map(async (url, i) => {
          const path = join(args.cacheDir, `concat-url-${args.outName.replace(/[^a-zA-Z0-9.-]/g, "_")}-${i}.mp4`);
          if (existsSync(path) && statSync(path).size > 1024)
            return path;
          const r = await fetch(url);
          if (!r.ok)
            throw new Error(`Part download failed (${r.status}).`);
          writeFileSync(path, Buffer.from(await r.arrayBuffer()));
          return path;
        }));
        partPaths.length = 0;
        partPaths.push(...fetched);
      }
      for (const path of partPaths) {
        if (!existsSync(path))
          return fail("A rendered part is missing from the cache. Tap Retry to render again.");
      }
      if (partPaths.length === 1) {
        const bytes = readFileSync(partPaths[0]);
        writeFileSync(outPath, bytes);
      } else {
        const listPath = join(args.cacheDir, `concat-${Date.now()}.txt`);
        writeFileSync(listPath, partPaths.map((path) => `file '${path.replace(/'/g, "'\\''")}'`).join(`
`));
        const res = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listPath,
          "-c",
          "copy",
          ...args.final ? ["-movflags", "+faststart"] : [],
          "-y",
          outPath
        ], { timeoutMs: 90000 });
        if (res.code !== 0 || !existsSync(outPath))
          return fail(`Joining clip parts failed: ${res.stderr.trim().split(`
`).pop()?.slice(0, 200) ?? "ffmpeg error"}`);
      }
      const probed = args.final ? await probe(outPath) : null;
      const bytes = readFileSync(outPath);
      let posterBase64 = null;
      if (args.final) {
        const posterPath = join(args.cacheDir, `poster-${Date.now()}.jpg`);
        const poster = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          "1",
          "-i",
          outPath,
          "-frames:v",
          "1",
          "-q:v",
          "4",
          "-y",
          posterPath
        ], { timeoutMs: 60000 });
        if (poster.code === 0 && existsSync(posterPath))
          posterBase64 = readFileSync(posterPath).toString("base64");
      }
      const slice = args.length != null ? bytes.subarray(args.offset ?? 0, (args.offset ?? 0) + args.length) : bytes;
      return {
        ok: true,
        error: null,
        base64: slice.toString("base64"),
        posterBase64,
        sizeBytes: bytes.length,
        width: probed?.width ?? 0,
        height: probed?.height ?? 0,
        durationSec: probed?.durationSec ?? 0
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Joining clip parts failed.");
    }
  },
  async makeCover(args) {
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      let segmentPath = args.segmentPath;
      if (args.urls.length > 0) {
        const dl = await downloadChunkToFile(args.urls, args.chunkStartSec, args.chunkStartSec + 4, args.cacheDir, `cover-chunk-${Date.now()}.mp4`);
        if (!dl.ok || !dl.path)
          return { ok: false, error: dl.error ?? "Segment download failed.", base64: null };
        segmentPath = dl.path;
      } else if (args.sourceBase64) {
        segmentPath = join(args.cacheDir, `cover-src-${Date.now()}.mp4`);
        writeFileSync(segmentPath, Buffer.from(args.sourceBase64, "base64"));
      }
      if (!existsSync(segmentPath))
        return { ok: false, error: "Source segment is missing. Re-render the clip first.", base64: null };
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const outPath = join(args.cacheDir, `cover-${stamp}.jpg`);
      const hook = args.hook.trim();
      let filter = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";
      if (hook) {
        const hookPath = join(args.cacheDir, `cover-hook-${stamp}.txt`);
        writeFileSync(hookPath, wrapText(hook, 18));
        filter += `,drawtext=fontfile=${hasDevanagari(hook) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${hookPath}:fontsize=84:fontcolor=white:x=(w-text_w)/2:y=h*0.12:line_spacing=10:box=1:boxcolor=black@0.55:boxborderw=28`;
      }
      const res = await run("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        String(Math.max(0, args.atSec)),
        "-i",
        segmentPath,
        "-frames:v",
        "1",
        "-vf",
        filter,
        "-q:v",
        "3",
        "-y",
        outPath
      ], { timeoutMs: 90000 });
      if (res.code !== 0 || !existsSync(outPath)) {
        return { ok: false, error: "Cover could not be created.", base64: null };
      }
      return { ok: true, error: null, base64: readFileSync(outPath).toString("base64") };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Cover could not be created.",
        base64: null
      };
    }
  },
  async probeSource(args) {
    const empty = {
      ok: false,
      error: null,
      title: null,
      uploader: null,
      durationSec: null,
      isLive: false,
      viewers: null,
      startedAtSec: null,
      thumbnailUrl: null,
      frameBase64: null,
      frameAtSec: null,
      streamUrls: [],
      previewUrls: [],
      dataUrls: [],
      heatmap: [],
      chapters: [],
      cues: [],
      liveEdgeSq: null,
      liveSegDur: null
    };
    const started = Date.now();
    try {
      const vid = youtubeVideoId(args.url);
      if (vid) {
        const phoneFast = hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId) && readPhoneCaptions(args.cacheDir, vid, args.deviceId).cues.length > 0;
        const ytdlp = phoneFast ? null : await ensureYtDlp(args.cacheDir).catch(() => null);
        const [fast, streamUrls, dataUrls, previewUrls] = await Promise.all([
          fastWatchInfo(args.url, 6000),
          ytdlp ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "fast", false) : Promise.resolve([]),
          ytdlp ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false) : Promise.resolve([]),
          ytdlp ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false) : Promise.resolve([])
        ]);
        if (!fast || !fast.title && !fast.durationSec) {
          return {
            ...empty,
            error: "This link could not be read. Check the link is public and paste it again.",
            thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`
          };
        }
        const frameAtSec = fast.durationSec ? Math.round(Math.min(Math.max(5, fast.durationSec * 0.25), Math.max(5, fast.durationSec - 5))) : 5;
        const phoneCues = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
        const [frameBytes, cueResult] = await Promise.all([
          storyboardFrame(args.url, frameAtSec, args.cacheDir, 854, 3),
          phoneCues.cues.length > 0 ? Promise.resolve(phoneCues) : withTimeout(cuesFromWatchInfo(fast, args.captionLang ?? "auto"), 2500, { cues: [], lang: null })
        ]);
        let liveEdgeSq = null;
        let liveSegDur = null;
        if (fast.isLive && streamUrls[0]) {
          const manifest = await fetchLiveManifest(streamUrls[0]);
          if (manifest) {
            liveEdgeSq = manifest.edgeSq;
            liveSegDur = manifest.segDur;
          }
        }
        console.log(`[probeSource] fast ${Date.now() - started}ms urls=${streamUrls.length} frame=${!!frameBytes}`);
        return {
          ok: true,
          error: null,
          title: fast.title,
          uploader: fast.uploader,
          durationSec: fast.durationSec,
          isLive: fast.isLive,
          viewers: fast.viewers,
          startedAtSec: null,
          thumbnailUrl: fast.thumbnailUrl,
          frameBase64: frameBytes ? frameBytes.toString("base64") : null,
          frameAtSec: frameBytes ? frameAtSec : null,
          streamUrls: streamUrls.length ? streamUrls : dataUrls,
          previewUrls,
          dataUrls: dataUrls.length ? dataUrls : streamUrls,
          heatmap: fast.heatmap,
          chapters: [],
          cues: cueResult.cues,
          liveEdgeSq,
          liveSegDur
        };
      }
      const ytdlp = await ensureYtDlp(args.cacheDir);
      const { info, error, streamUrls, dataUrls, previewUrls } = await nonYtInfo(ytdlp, args.cacheDir, args.url, "fast");
      if (!info)
        return { ...empty, error };
      const isLive = info.is_live === true || info.live_status === "is_live";
      const liveMeta = isLive ? await enrichLiveMeta(args.url) : null;
      const startedAtSec = liveMeta?.startedAtSec ?? (typeof info.timestamp === "number" ? info.timestamp : null);
      return {
        ...empty,
        ok: true,
        error: null,
        title: liveMeta?.title ?? (typeof info.title === "string" ? info.title : null),
        uploader: typeof info.uploader === "string" ? info.uploader : typeof info.channel === "string" ? info.channel : null,
        durationSec: typeof info.duration === "number" ? info.duration : isLive && startedAtSec ? Math.max(0, Math.floor(Date.now() / 1000) - startedAtSec) : null,
        isLive,
        viewers: liveMeta?.viewers ?? (typeof info.concurrent_view_count === "number" ? info.concurrent_view_count : null),
        startedAtSec,
        thumbnailUrl: liveMeta?.thumbnailUrl ?? (typeof info.thumbnail === "string" ? info.thumbnail : null),
        streamUrls,
        previewUrls,
        dataUrls: dataUrls.length ? dataUrls : streamUrls
      };
    } catch (e) {
      return { ...empty, error: e instanceof Error ? e.message : "Could not read this link." };
    }
  },
  async previewSegment(args) {
    const fail = (error) => ({
      ok: false,
      error,
      base64: null,
      durationSec: 0,
      sizeBytes: 0,
      debug: ""
    });
    const started = Date.now();
    try {
      const dur = Math.min(15, Math.max(2, args.endSec - args.startSec));
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const buildFrom = async (dl) => {
        const outPath = join(args.cacheDir, `preview-${stamp}.mp4`);
        const copy = dl.offsetSec > 0.4 ? { code: 1 } : await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-i",
          dl.path,
          ...dl.audioPath ? ["-i", dl.audioPath] : [],
          "-map",
          "0:v:0",
          "-map",
          dl.audioPath ? "1:a:0" : "0:a?",
          "-c",
          "copy",
          "-t",
          String(dur + dl.offsetSec + 1),
          "-movflags",
          "+faststart",
          "-y",
          outPath
        ], { timeoutMs: 12000 });
        if (copy.code === 0 && existsSync(outPath)) {
          const bytes = readFileSync(outPath);
          if (bytes.length >= 1e4)
            return bytes;
        }
        const ff = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          String(Math.max(0, dl.offsetSec)),
          "-t",
          String(dur),
          "-i",
          dl.path,
          ...dl.audioPath ? ["-ss", String(Math.max(0, dl.audioOffsetSec)), "-t", String(dur), "-i", dl.audioPath] : [],
          "-map",
          "0:v:0",
          "-map",
          dl.audioPath ? "1:a:0" : "0:a?",
          "-vf",
          "scale='min(360,iw)':-2:flags=fast_bilinear,fps=24",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-tune",
          "zerolatency",
          "-crf",
          "30",
          "-maxrate",
          "500k",
          "-bufsize",
          "1000k",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "64k",
          "-ac",
          "2",
          "-movflags",
          "+faststart",
          "-y",
          outPath
        ], { timeoutMs: 15000 });
        if (ff.code !== 0 || !existsSync(outPath))
          return null;
        const bytes = readFileSync(outPath);
        return bytes.length >= 1e4 ? bytes : null;
      };
      const build = async (urls) => {
        const dl = await downloadChunkToFile(urls, args.startSec, args.startSec + dur, args.cacheDir, `preview-chunk-${stamp}.mp4`);
        if (!dl.ok || !dl.path) {
          console.log(`[previewSegment] download fail: ${dl.error ?? ""} [${dl.debug ?? ""}]`);
          return null;
        }
        return buildFrom({
          path: dl.path,
          audioPath: dl.audioPath,
          offsetSec: dl.offsetSec,
          audioOffsetSec: dl.audioOffsetSec
        });
      };
      let urls = args.streamUrls.filter((u) => u && !u.startsWith("phone://"));
      let bytes = null;
      const phone = findPhoneSegment(args.cacheDir, youtubeVideoId(args.url), args.startSec, args.startSec + dur, args.deviceId);
      if (phone)
        bytes = await withTimeout(buildFrom({
          path: phone.videoPath,
          audioPath: phone.audioPath,
          offsetSec: phone.offsetSec,
          audioOffsetSec: phone.audioOffsetSec
        }), 15000, null);
      if (!bytes && urls.length > 0)
        bytes = await withTimeout(build(urls), 12000, null);
      if (!bytes && Date.now() - started < 8000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false);
          if (urls.length > 0)
            bytes = await withTimeout(build(urls), 12000, null);
        }
      }
      console.log(`[previewSegment] ${bytes ? "ok" : "fail"} ${Date.now() - started}ms urls=${urls.length}`);
      if (!bytes)
        return fail("Preview could not load yet. Tap Retry preview \u2014 your phone will fetch it.");
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        durationSec: dur,
        sizeBytes: bytes.length,
        debug: `preview:${Date.now() - started}ms`
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Preview could not be loaded. Tap Retry.");
    }
  },
  async filmstrip(args) {
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const count = 6;
      const vid = youtubeVideoId(args.url);
      if (vid) {
        const frames = (await Promise.all(Array.from({ length: count }, async (_, i) => {
          const atSec = Math.round(args.startSec + args.windowSec * i / (count - 1));
          const bytes = await storyboardFrame(args.url, atSec, args.cacheDir, 384, 2);
          return bytes ? { atSec, base64: bytes.toString("base64") } : null;
        }))).filter((f) => f !== null);
        if (frames.length >= 4) {
          console.log(`[filmstrip] storyboard ${Date.now() - started}ms n=${frames.length}`);
          return { ok: true, error: null, frames };
        }
      }
      let urls = (args.streamUrls ?? []).filter(Boolean);
      const collect = async (u) => {
        const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const hls = isHlsUrl(u[0]);
        const index = hls ? null : await getTrackIndex(u[0], args.cacheDir);
        const jobs = Array.from({ length: count }, async (_, i) => {
          const atSec = Math.round(args.startSec + args.windowSec * i / (count - 1));
          const ranged = hls ? await downloadHlsRange(u[0], atSec, atSec + 1, args.cacheDir, `strip-seg-${stamp}-${i}.mp4`).catch(() => null) : await downloadRangedTrack(u[0], atSec, atSec + 1, args.cacheDir, `strip-seg-${stamp}-${i}.mp4`, index).catch(() => null);
          if (!ranged)
            return null;
          const framePath = join(args.cacheDir, `strip-${stamp}-${i}.jpg`);
          const fr = await run("ffmpeg", [
            "-hide_banner",
            "-loglevel",
            "error",
            "-ss",
            String(ranged.offsetSec),
            "-i",
            ranged.path,
            "-frames:v",
            "1",
            "-vf",
            "scale=384:-2",
            "-q:v",
            "4",
            "-y",
            framePath
          ], { timeoutMs: 8000 });
          return fr.code === 0 && existsSync(framePath) ? { atSec, base64: readFileSync(framePath).toString("base64") } : null;
        });
        return (await Promise.all(jobs)).filter((f) => f !== null);
      };
      let frames = [];
      if (urls.length > 0)
        frames = await withTimeout(collect(urls), 15000, []);
      if (frames.length < 4 && Date.now() - started < 12000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false);
          if (urls.length > 0) {
            const retry = await withTimeout(collect(urls), 15000, []);
            if (retry.length > frames.length)
              frames = retry;
          }
        }
      }
      if (frames.length === 0)
        return {
          ok: false,
          error: "Timeline frames could not be loaded. You can still type the moment time manually.",
          frames: []
        };
      return { ok: true, error: null, frames };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Timeline frames could not be loaded.",
        frames: []
      };
    }
  },
  async layoutFrame(args) {
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const grab = async (urls) => {
        const ranged = await downloadRangedTrack(urls[0], args.atSec, args.atSec + 0.1, args.cacheDir, `layout-chunk-${stamp}.mp4`).catch(() => null);
        const dl = ranged ? { ok: true, path: ranged.path, offsetSec: ranged.offsetSec } : await downloadChunkToFile(urls, args.atSec, args.atSec + 2, args.cacheDir, `layout-chunk-${stamp}.mp4`);
        if (!dl.ok || !dl.path)
          return null;
        const framePath = join(args.cacheDir, `layout-frame-${stamp}.jpg`);
        const fr = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          String(Math.max(0, dl.offsetSec + 0.4)),
          "-i",
          dl.path,
          "-frames:v",
          "1",
          "-vf",
          "scale='min(1280,iw)':-2:flags=fast_bilinear",
          "-q:v",
          "3",
          "-y",
          framePath
        ], { timeoutMs: 1e4 });
        if (fr.code !== 0 || !existsSync(framePath))
          return null;
        return readFileSync(framePath);
      };
      let urls = args.streamUrls.filter((u) => u && !u.startsWith("phone://"));
      let bytes = null;
      let debug = "stream";
      const phone = findPhoneSegment(args.cacheDir, youtubeVideoId(args.url), args.atSec, args.atSec + 1, args.deviceId);
      if (phone) {
        const framePath = join(args.cacheDir, `layout-frame-${stamp}.jpg`);
        const fr = await run("ffmpeg", [
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          String(Math.max(0, phone.offsetSec + 0.4)),
          "-i",
          phone.videoPath,
          "-frames:v",
          "1",
          "-vf",
          "scale='min(1280,iw)':-2:flags=fast_bilinear",
          "-q:v",
          "3",
          "-y",
          framePath
        ], { timeoutMs: 1e4 });
        if (fr.code === 0 && existsSync(framePath)) {
          const b = readFileSync(framePath);
          if (b.length > 2000) {
            bytes = b;
            debug = "phone-segment";
          }
        }
      }
      const storyboardDelayed = (async () => {
        if (urls.length > 0)
          await new Promise((r) => setTimeout(r, 4000));
        const sb = await storyboardFrame(args.url, args.atSec, args.cacheDir, 854, 3);
        if (sb && sb.length > 2000)
          debug = "storyboard-race";
        return sb;
      })();
      if (!bytes)
        bytes = urls.length > 0 ? await Promise.race([
          withTimeout(grab(urls), 12000, null),
          storyboardDelayed
        ]) : await storyboardDelayed;
      if ((!bytes || bytes.length < 5000) && Date.now() - started < 6000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false);
          if (urls.length > 0)
            bytes = await withTimeout(grab(urls), 12000, null);
        }
      }
      if (!bytes || bytes.length < 5000) {
        const sb = await storyboardFrame(args.url, args.atSec, args.cacheDir, 854, 3);
        if (sb && sb.length > 2000) {
          bytes = sb;
          debug = "storyboard-fallback";
        }
      }
      if (!bytes || bytes.length < 2000) {
        return {
          ok: false,
          error: "A frame could not be pulled at this moment. Tap Retry.",
          base64: null,
          atSec: Math.round(args.atSec),
          width: 0,
          height: 0,
          debug: ""
        };
      }
      console.log(`[layoutFrame] ${debug} ${Date.now() - started}ms`);
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        atSec: Math.round(args.atSec),
        width: 854,
        height: 480,
        debug: `${debug}:${Date.now() - started}ms`
      };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "A sharp frame could not be pulled. Tap Retry.",
        base64: null,
        atSec: Math.round(args.atSec),
        width: 0,
        height: 0,
        debug: ""
      };
    }
  },
  async liveCatalog(args) {
    const queries = [
      { q: "bgmi live", category: "BGMI", kind: "Games", language: "Hindi", must: /bgmi|battlegrounds/i },
      { q: "free fire live", category: "Free Fire", kind: "Games", language: "Hindi", must: /free ?fire/i },
      { q: "gta 5 live gameplay hindi", category: "GTA", kind: "Games", language: "Hindi", must: /gta|grand theft/i },
      { q: "valorant live", category: "Valorant", kind: "Games", language: "English", must: /valorant|valo/i },
      { q: "minecraft live", category: "Minecraft", kind: "Games", language: "English", must: /minecraft/i },
      { q: "hindi podcast live", category: "Podcast", kind: "Podcast", language: "Hindi", must: /podcast|talk show|interview|baithak|adda/i },
      { q: "just chatting live hindi", category: "Just Chatting", kind: "Just Chatting", language: "Hindi", must: /chatting|talk|chat|adda|q&a|ama/i },
      { q: "hindi news live tv", category: "News", kind: "News", language: "Hindi", must: /news|samachar|khabar|live tv/i },
      { q: "lofi radio live music", category: "Music", kind: "Music", language: "English", must: /lofi|radio|beats|music|chill/i },
      { q: "cricket live hindi commentary", category: "Cricket", kind: "Sports", language: "Hindi", must: /cricket|t20|ipl|match/i }
    ];
    const cachePath = join(args.cacheDir, "live-catalog-cache.json");
    const readDiskCache = () => {
      try {
        if (!existsSync(cachePath))
          return null;
        const data = JSON.parse(readFileSync(cachePath, "utf8"));
        return data.streams?.length ? data : null;
      } catch {
        return null;
      }
    };
    const fetchFresh = async () => {
      const [results, twitchRows, kickRows] = await Promise.all([
        Promise.all(queries.map((q) => searchLiveStreams(q))),
        fetchTwitchLiveCatalog().catch(() => []),
        fetchKickLiveCatalog().catch(() => [])
      ]);
      const seen = new Set;
      const streams = [...results.flat(), ...twitchRows, ...kickRows].filter((s) => {
        if (seen.has(s.url))
          return false;
        seen.add(s.url);
        return true;
      }).sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0)).slice(0, 48);
      if (streams.length > 0) {
        liveCatalogMemCache = { at: Date.now(), streams };
        try {
          mkdirSync(args.cacheDir, { recursive: true });
          writeFileSync(cachePath, JSON.stringify(liveCatalogMemCache));
        } catch {}
      }
      return streams;
    };
    try {
      const mem = liveCatalogMemCache;
      if (mem && Date.now() - mem.at < 5 * 60 * 1000)
        return { ok: true, error: null, streams: mem.streams };
      const disk = readDiskCache();
      if (disk && Date.now() - disk.at < 5 * 60 * 1000) {
        liveCatalogMemCache = disk;
        return { ok: true, error: null, streams: disk.streams };
      }
      if (disk && Date.now() - disk.at < 60 * 60 * 1000) {
        liveCatalogMemCache = disk;
        fetchFresh().catch(() => {
          return;
        });
        return { ok: true, error: null, streams: disk.streams };
      }
      const started = Date.now();
      const streams = await withTimeout(fetchFresh(), 20000, []);
      console.log(`[liveCatalog] yt+twitch+kick ${Date.now() - started}ms n=${streams.length} tw=${streams.filter((x) => x.platform === "twitch").length} kick=${streams.filter((x) => x.platform === "kick").length}`);
      if (streams.length > 0)
        return { ok: true, error: null, streams };
      if (disk)
        return { ok: true, error: null, streams: disk.streams };
      const seedAgeH = (Date.now() - TRENDING_SEED_AT) / 3600000;
      if (TRENDING_SEED.length > 0 && seedAgeH < 12)
        return { ok: true, error: null, streams: TRENDING_SEED };
      return {
        ok: false,
        error: "Live streams could not be fetched just now. Tap refresh in a minute.",
        streams: []
      };
    } catch (e) {
      const disk = readDiskCache();
      if (disk)
        return { ok: true, error: null, streams: disk.streams };
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Live streams could not be fetched.",
        streams: []
      };
    }
  },
  async energyMoments(args) {
    const fail = (error, debug = "") => ({
      ok: false,
      error,
      picks: [],
      capturePath: null,
      captureDurSec: 0,
      scannedSec: 0,
      debug
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const clipLen = Math.max(10, args.clipLengthSec);
      const count = Math.max(1, Math.min(5, args.count));
      if (args.isLive) {
        const url = args.urls.find((u) => !u.startsWith("phone://"));
        if (!url)
          return fail("Live feed URL is missing. Tap Retry.");
        const captureDur = Math.round(Math.min(150, Math.max(60, clipLen * 2 + 30)));
        const dl = await downloadLiveChunk(url, args.liveEdgeSq ?? null, args.liveSegDur ?? null, 0, captureDur, 0, captureDur, args.cacheDir, `live-capture-${stamp}.mp4`);
        if (!dl.ok || !dl.path)
          return fail(dl.error ?? "Live capture failed.", "live-capture");
        const probed = await probe(dl.path);
        const actualDur = probed?.durationSec ?? captureDur;
        if (actualDur < Math.min(20, clipLen))
          return fail("The live capture was too short to pick a moment. Tap Retry.", `captureDur=${actualDur}`);
        const scan = await scanEnergyPerSecond(dl.path, dl.offsetSec, actualDur - dl.offsetSec, false);
        if (!scan)
          return fail("Could not read the live capture audio.", "scan");
        const picks = pickEnergyWindows([{ baseSec: dl.offsetSec, ...scan }], clipLen, count, actualDur);
        console.log(`[energyMoments] live capture=${Math.round(actualDur)}s picks=${picks.map((p) => `${p.startSec}-${p.endSec}@${p.score}`).join(",")}`);
        return {
          ok: picks.length > 0,
          error: picks.length ? null : "No high-energy moment found in the live capture.",
          picks,
          capturePath: dl.path,
          captureDurSec: actualDur,
          scannedSec: Math.round(actualDur),
          debug: `live-capture ${captureDur}s`
        };
      }
      let localPath = null;
      if (args.segmentPath && existsSync(args.segmentPath))
        localPath = args.segmentPath;
      else if (args.segmentBase64) {
        localPath = join(args.cacheDir, `energy-src-${stamp}.mp4`);
        writeFileSync(localPath, Buffer.from(args.segmentBase64, "base64"));
      }
      const durationSec = Math.max(0, args.durationSec);
      if (!localPath && args.urls.length === 0)
        return fail("No source available to scan for moments.");
      if (durationSec > 0 && durationSec < 15)
        return fail("Video is too short for auto moments.");
      const windowLen = durationSec <= 900 ? 240 : 90;
      const starts = [];
      if (durationSec <= 900) {
        for (let s = 0;s < durationSec; s += windowLen)
          starts.push(s);
      } else {
        const n = 8;
        for (let i = 0;i < n; i++)
          starts.push(Math.floor(durationSec * 0.02 + (durationSec * 0.93 - windowLen) * (i / (n - 1))));
      }
      const windows = [];
      let scannedSec = 0;
      const scanOne = async (start) => {
        const len = Math.min(windowLen, durationSec - start);
        if (len < Math.min(20, clipLen))
          return;
        let scan = null;
        if (localPath) {
          scan = await scanEnergyPerSecond(localPath, start, len, false);
        } else if (isHlsUrl(args.urls[0])) {
          const seg = await downloadHlsRange(args.urls[0], start, start + len, args.cacheDir, `energy-${stamp}-${start}.mp4`);
          if (seg)
            scan = await scanEnergyPerSecond(seg.path, seg.offsetSec, len, false);
        } else {
          scan = await scanEnergyPerSecond(args.urls[0], start, len, true);
        }
        if (scan) {
          windows.push({ baseSec: start, ...scan });
          scannedSec += len;
        }
      };
      let idx = 0;
      await Promise.all(Array.from({ length: Math.min(3, starts.length) }, async () => {
        while (idx < starts.length)
          await scanOne(starts[idx++]);
      }));
      if (windows.length === 0)
        return fail("Could not scan this video for high-energy moments.", `windows=${starts.length}`);
      const picks = pickEnergyWindows(windows, clipLen, count, durationSec);
      console.log(`[energyMoments] scanned=${scannedSec}s windows=${windows.length} picks=${picks.map((p) => `${p.startSec}-${p.endSec}@${p.score}/loud${p.loudDb}`).join(",")}`);
      return {
        ok: picks.length > 0,
        error: picks.length ? null : "No high-energy moment found.",
        picks,
        capturePath: null,
        captureDurSec: 0,
        scannedSec,
        debug: `windows=${windows.length}/${starts.length}`
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Moment scan failed.", "exception");
    }
  }
});

// server/src/schema.ts
var LAYOUTS = [
  "gaming_pro",
  "gaming",
  "gaming_pip",
  "face",
  "blur",
  "podcast_split",
  "podcast_solo",
  "hook_banner",
  "caption_focus",
  "full_zoom",
  "reaction_split",
  "minimal_fit",
  "split",
  "circle_cam",
  "game_only",
  "whole",
  "big_cam",
  "cam_box",
  "cam_game",
  "cam_top",
  "free_cam",
  "side_cam",
  "triple",
  "two_cams",
  "full_cam",
  "blur_cam",
  "polaroid",
  "square"
];
var CAPTION_TEMPLATES = [
  "bold-yellow",
  "karaoke",
  "minimal-white",
  "neon-gaming",
  "hindi",
  "boxed",
  "violet-pop",
  "beast-pop",
  "box-pop",
  "neon-pop",
  "comic-pop",
  "pixel-pop",
  "glitch",
  "fire-pop",
  "ice-pop",
  "typewriter",
  "bubble",
  "outline",
  "shadow-3d",
  "clean-pop",
  "meme-pop",
  "royal-gold",
  "mint-fresh",
  "sunset-pop",
  "sky-bold",
  "pink-pop",
  "script-pop"
];
var AUDIO_MODES = ["original", "hindi", "english"];
var jobs = sqliteTable("jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deviceId: text("device_id"),
  accessToken: text("access_token"),
  sourceUrl: text("source_url").notNull(),
  platform: text("platform", {
    enum: ["youtube", "twitch", "kick", "upload"]
  }).notNull(),
  sourceKind: text("source_kind").notNull(),
  sourceTitle: text("source_title"),
  sourceAuthor: text("source_author"),
  thumbnailBlobKey: text("thumbnail_blob_key"),
  sourceBlobKey: text("source_blob_key"),
  mode: text("mode", { enum: ["auto", "manual"] }).notNull(),
  clipLengthSec: integer("clip_length_sec").notNull(),
  clipCount: integer("clip_count").notNull(),
  manualStartSec: integer("manual_start_sec"),
  manualEndSec: integer("manual_end_sec"),
  layout: text("layout", { enum: LAYOUTS }).notNull(),
  layoutSettings: text("layout_settings"),
  captions: integer("captions", { mode: "boolean" }).notNull().default(true),
  captionTemplate: text("caption_template", { enum: CAPTION_TEMPLATES }).notNull().default("bold-yellow"),
  captionSettings: text("caption_settings"),
  quality: text("quality", { enum: ["data", "fast", "hd"] }).notNull().default("fast"),
  isLive: integer("is_live", { mode: "boolean" }).notNull().default(false),
  liveBackSec: integer("live_back_sec").notNull().default(0),
  liveEdgeSq: integer("live_edge_sq"),
  liveSegDur: real("live_seg_dur"),
  captionLang: text("caption_lang").notNull().default("auto"),
  hookTitle: text("hook_title"),
  hookStyle: text("hook_style").notNull().default("banner"),
  hookTemplate: text("hook_template"),
  hookSettings: text("hook_settings"),
  suggestedHook: text("suggested_hook"),
  seoCaption: text("seo_caption"),
  watermark: text("watermark"),
  progressBar: integer("progress_bar", { mode: "boolean" }).notNull().default(false),
  normalizeAudio: integer("normalize_audio", { mode: "boolean" }).notNull().default(true),
  audioMode: text("audio_mode", { enum: AUDIO_MODES }).notNull().default("original"),
  audioSettings: text("audio_settings"),
  punchZoom: integer("punch_zoom", { mode: "boolean" }).notNull().default(false),
  stage: text("stage"),
  progressPct: integer("progress_pct").notNull().default(0),
  sourceDurationSec: integer("source_duration_sec"),
  sourceCachePath: text("source_cache_path"),
  sourceUrls: text("source_urls"),
  analyzed: integer("analyzed", { mode: "boolean" }).notNull().default(false),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  status: text("status", {
    enum: ["queued", "processing", "ready", "needs_attention", "failed"]
  }).notNull().default("queued"),
  statusNote: text("status_note"),
  agentTaskId: text("agent_task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var clips = sqliteTable("clips", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: integer("job_id").notNull(),
  slotIndex: integer("slot_index").notNull(),
  title: text("title"),
  hook: text("hook"),
  startSec: integer("start_sec"),
  endSec: integer("end_sec"),
  layout: text("layout", { enum: LAYOUTS }),
  layoutSettings: text("layout_settings"),
  captionTemplate: text("caption_template", { enum: CAPTION_TEMPLATES }),
  captionSettings: text("caption_settings"),
  captionText: text("caption_text"),
  captionCues: text("caption_cues"),
  hookStyle: text("hook_style"),
  hookTemplate: text("hook_template"),
  hookSettings: text("hook_settings"),
  segmentCachePath: text("segment_cache_path"),
  partsDone: integer("parts_done").notNull().default(0),
  attempts: integer("attempts").notNull().default(0),
  partPaths: text("part_paths"),
  chunkPaths: text("chunk_paths"),
  coverBlobKey: text("cover_blob_key"),
  audioMode: text("audio_mode", { enum: AUDIO_MODES }),
  audioSettings: text("audio_settings"),
  dubScript: text("dub_script"),
  dubAudioKey: text("dub_audio_key"),
  dubKey: text("dub_key"),
  dubNote: text("dub_note"),
  stage: text("stage"),
  status: text("status", {
    enum: ["queued", "processing", "ready", "needs_attention", "failed"]
  }).notNull().default("queued"),
  statusNote: text("status_note"),
  videoBlobKey: text("video_blob_key"),
  videoSizeBytes: integer("video_size_bytes"),
  seoCaption: text("seo_caption"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var templates = sqliteTable("templates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deviceId: text("device_id"),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["layout", "caption"] }).notNull(),
  layout: text("layout", { enum: LAYOUTS }),
  settings: text("settings").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var trendingStreams = sqliteTable("trending_streams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  platform: text("platform", { enum: ["youtube", "twitch", "kick"] }).notNull(),
  title: text("title").notNull(),
  streamer: text("streamer").notNull(),
  category: text("category"),
  language: text("language"),
  viewers: integer("viewers"),
  url: text("url").notNull(),
  thumbnailBlobKey: text("thumbnail_blob_key"),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  kind: text("kind"),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var sourceCache = sqliteTable("source_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cacheKey: text("cache_key").notNull().unique(),
  data: text("data").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var dubCache = sqliteTable("dub_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cacheKey: text("cache_key").notNull().unique(),
  script: text("script").notNull(),
  audioBlobKey: text("audio_blob_key").notNull(),
  audioBase64: text("audio_base64"),
  genMs: integer("gen_ms").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var trendingState = sqliteTable("trending_state", {
  id: integer("id").primaryKey(),
  callbackToken: text("callback_token"),
  status: text("status", { enum: ["idle", "refreshing", "error"] }).notNull().default("idle"),
  error: text("error"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
});

// server/src/actions.ts
var statusSchema = _enum([
  "queued",
  "processing",
  "ready",
  "needs_attention",
  "failed"
]);
var layoutSchema = _enum(LAYOUTS);
var captionTemplateSchema = _enum(CAPTION_TEMPLATES);
var authShape = {
  deviceId: string2().trim().min(1).max(80).optional(),
  accessToken: string2().trim().min(1).max(80).optional()
};
function validDeviceId(value) {
  return value && /^[A-Za-z0-9-]{8,80}$/.test(value) ? value : null;
}
function isDirectOwner(ctx) {
  const viewer = ctx.viewer;
  if (!viewer?.isOwner)
    return false;
  return !(("delegate" in viewer) && viewer.delegate);
}
async function ownJob(ctx, jobId, deviceId) {
  const device = validDeviceId(deviceId);
  if (!device)
    return null;
  const db = ctx.db();
  const [job] = await db.select().from(jobs).where(and(eq(jobs.id, jobId), isDirectOwner(ctx) ? or(eq(jobs.deviceId, device), isNull(jobs.deviceId)) : eq(jobs.deviceId, device)));
  return job ?? null;
}
async function ownClip(ctx, clipId, deviceId) {
  const device = validDeviceId(deviceId);
  if (!device)
    return null;
  const db = ctx.db();
  const [clip] = await db.select().from(clips).where(eq(clips.id, clipId));
  if (!clip)
    return null;
  const job = await ownJob(ctx, clip.jobId, device);
  if (!job)
    return null;
  return { clip, job };
}
var PHONE_RENDER_STAGE = "Rendering on your phone";
var PHONE_RENDER_CLAIM_MS = 10 * 60 * 1000;
var PHONE_RENDER_MARKER = "phone-render://";
function phoneRenderedFileName(clip) {
  if (clip.status !== "ready" || clip.videoBlobKey)
    return null;
  const path = clip.segmentCachePath;
  if (!path || !path.startsWith(PHONE_RENDER_MARKER))
    return null;
  const name = path.slice(PHONE_RENDER_MARKER.length).trim();
  return name || null;
}
function isPhoneRenderClaimed(clip, now = Date.now()) {
  return clip.status === "processing" && clip.stage === PHONE_RENDER_STAGE && now - clip.updatedAt.getTime() < PHONE_RENDER_CLAIM_MS;
}
async function deviceJobLimitError(ctx, device) {
  const db = ctx.db();
  const mine = await db.select().from(jobs).where(eq(jobs.deviceId, device));
  const active = mine.filter((j) => j.status === "queued" || j.status === "processing").length;
  if (active >= 3)
    return "You already have 3 clip jobs running. Wait for one to finish, then make more.";
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = mine.filter((j) => j.createdAt >= dayAgo).length;
  if (recent >= 40)
    return "Daily clip limit reached for this device. Please try again tomorrow.";
  return null;
}
var jobSchema = object({
  id: number2(),
  sourceUrl: string2(),
  platform: _enum(["youtube", "twitch", "kick", "upload"]),
  sourceKind: string2(),
  sourceTitle: string2().nullable(),
  sourceAuthor: string2().nullable(),
  thumbnailUrl: string2().nullable(),
  mode: _enum(["auto", "manual"]),
  clipLengthSec: number2(),
  clipCount: number2(),
  manualStartSec: number2().nullable(),
  manualEndSec: number2().nullable(),
  layout: layoutSchema,
  layoutSettings: string2().nullable(),
  captions: boolean2(),
  captionTemplate: captionTemplateSchema,
  captionSettings: string2().nullable(),
  quality: _enum(["data", "fast", "hd"]),
  hookTitle: string2().nullable(),
  hookStyle: string2(),
  hookTemplate: string2().nullable(),
  hookSettings: string2().nullable(),
  analyzed: boolean2(),
  suggestedHook: string2().nullable(),
  seoCaption: string2().nullable(),
  watermark: string2().nullable(),
  progressBar: boolean2(),
  normalizeAudio: boolean2(),
  audioMode: _enum(AUDIO_MODES),
  audioSettings: string2().nullable(),
  punchZoom: boolean2(),
  stage: string2().nullable(),
  progressPct: number2(),
  sourceDurationSec: number2().nullable(),
  isLive: boolean2(),
  liveBackSec: number2(),
  captionLang: string2(),
  status: statusSchema,
  statusNote: string2().nullable(),
  readyClips: number2(),
  totalClips: number2(),
  createdAt: string2(),
  updatedAt: string2(),
  startedAt: string2().nullable(),
  finishedAt: string2().nullable()
});
var clipSchema = object({
  id: number2(),
  jobId: number2(),
  slotIndex: number2(),
  title: string2().nullable(),
  hook: string2().nullable(),
  hookStyle: string2(),
  hookTemplate: string2().nullable(),
  hookSettings: string2().nullable(),
  startSec: number2().nullable(),
  endSec: number2().nullable(),
  status: statusSchema,
  statusNote: string2().nullable(),
  stage: string2().nullable(),
  videoUrl: string2().nullable(),
  videoSizeBytes: number2().nullable(),
  savedOnPhone: boolean2(),
  phoneFileName: string2().nullable(),
  coverUrl: string2().nullable(),
  seoCaption: string2().nullable(),
  captionText: string2().nullable(),
  captionCues: string2().nullable(),
  captionTemplate: captionTemplateSchema,
  captionSettings: string2().nullable(),
  layout: layoutSchema,
  layoutSettings: string2().nullable(),
  platform: _enum(["youtube", "twitch", "kick", "upload"]),
  sourceTitle: string2().nullable(),
  sourceUrl: string2(),
  sourceDurationSec: number2().nullable(),
  quality: _enum(["data", "fast", "hd"]),
  captions: boolean2(),
  captionLang: string2(),
  audioMode: _enum(AUDIO_MODES),
  audioSettings: string2().nullable(),
  dubScript: string2().nullable(),
  dubNote: string2().nullable(),
  dubAudioUrl: string2().nullable(),
  normalizeAudio: boolean2(),
  progressBar: boolean2(),
  punchZoom: boolean2(),
  watermark: string2().nullable(),
  thumbnailUrl: string2().nullable(),
  createdAt: string2(),
  updatedAt: string2()
});
async function jobToClient(ctx, job, jobClips) {
  return {
    id: job.id,
    sourceUrl: job.sourceUrl,
    platform: job.platform,
    sourceKind: job.sourceKind,
    sourceTitle: job.sourceTitle,
    sourceAuthor: job.sourceAuthor,
    thumbnailUrl: job.thumbnailBlobKey ? await ctx.blobs.getUrl(job.thumbnailBlobKey).catch(() => null) : null,
    mode: job.mode,
    clipLengthSec: job.clipLengthSec,
    clipCount: job.clipCount,
    manualStartSec: job.manualStartSec,
    manualEndSec: job.manualEndSec,
    layout: job.layout,
    layoutSettings: job.layoutSettings,
    captions: job.captions,
    captionTemplate: job.captionTemplate,
    captionSettings: job.captionSettings,
    quality: job.quality,
    hookTitle: job.hookTitle,
    hookStyle: job.hookStyle,
    hookTemplate: job.hookTemplate,
    hookSettings: job.hookSettings,
    analyzed: job.analyzed,
    suggestedHook: job.suggestedHook,
    seoCaption: job.seoCaption,
    watermark: job.watermark,
    progressBar: job.progressBar,
    normalizeAudio: job.normalizeAudio,
    audioMode: job.audioMode,
    audioSettings: job.audioSettings,
    punchZoom: job.punchZoom,
    stage: job.stage,
    progressPct: job.progressPct,
    sourceDurationSec: job.sourceDurationSec,
    isLive: job.isLive,
    liveBackSec: job.liveBackSec,
    captionLang: job.captionLang,
    status: job.status,
    statusNote: job.statusNote,
    readyClips: jobClips.filter((c) => c.status === "ready").length,
    totalClips: jobClips.length,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    startedAt: job.startedAt ? job.startedAt.toISOString() : null,
    finishedAt: job.finishedAt ? job.finishedAt.toISOString() : null
  };
}
async function clipToClient(ctx, clip, job) {
  return {
    id: clip.id,
    jobId: clip.jobId,
    slotIndex: clip.slotIndex,
    title: clip.title,
    hook: clip.hook,
    hookStyle: clip.hookStyle ?? job?.hookStyle ?? "banner",
    hookTemplate: clip.hookTemplate ?? job?.hookTemplate ?? null,
    hookSettings: clip.hookSettings ?? job?.hookSettings ?? null,
    startSec: clip.startSec,
    endSec: clip.endSec,
    status: clip.status,
    statusNote: clip.statusNote,
    stage: clip.stage,
    videoUrl: clip.videoBlobKey ? await ctx.blobs.getUrl(clip.videoBlobKey).catch(() => null) : null,
    videoSizeBytes: clip.videoSizeBytes,
    savedOnPhone: phoneRenderedFileName(clip) !== null,
    phoneFileName: phoneRenderedFileName(clip),
    coverUrl: clip.coverBlobKey ? await ctx.blobs.getUrl(clip.coverBlobKey).catch(() => null) : null,
    seoCaption: clip.seoCaption,
    captionText: clip.captionText,
    captionCues: clip.captionCues,
    captionTemplate: clip.captionTemplate ?? job?.captionTemplate ?? "bold-yellow",
    captionSettings: clip.captionSettings ?? job?.captionSettings ?? null,
    layout: clip.layout ?? job?.layout ?? "face",
    layoutSettings: clip.layoutSettings ?? job?.layoutSettings ?? null,
    platform: job?.platform ?? "youtube",
    sourceTitle: job?.sourceTitle ?? null,
    sourceUrl: job?.sourceUrl ?? "",
    sourceDurationSec: job?.sourceDurationSec ?? null,
    quality: job?.quality ?? "fast",
    captions: job?.captions ?? true,
    captionLang: job?.captionLang ?? "auto",
    audioMode: clip.audioMode ?? job?.audioMode ?? "original",
    audioSettings: clip.audioSettings ?? job?.audioSettings ?? null,
    dubScript: clip.dubScript,
    dubNote: (validAudioMode(clip.audioMode) ?? validAudioMode(job?.audioMode)) === "original" ? null : clip.dubNote,
    dubAudioUrl: clip.dubAudioKey ? await ctx.blobs.getUrl(clip.dubAudioKey).catch(() => null) : null,
    normalizeAudio: job?.normalizeAudio ?? true,
    progressBar: job?.progressBar ?? false,
    punchZoom: job?.punchZoom ?? false,
    watermark: job?.watermark ?? null,
    thumbnailUrl: job?.thumbnailBlobKey ? await ctx.blobs.getUrl(job.thumbnailBlobKey).catch(() => null) : null,
    createdAt: clip.createdAt.toISOString(),
    updatedAt: clip.updatedAt.toISOString()
  };
}
var LINK_RE = /(?:https?:\/\/)?(?:www\.|m\.)?(?:music\.youtube\.com|youtube-nocookie\.com|youtube\.com|youtu\.be|clips\.twitch\.tv|twitch\.tv|kick\.com)(?:\/[^\s<>"'()[\]{}]*)?/i;
function extractLinkCandidate(raw) {
  const match = raw.match(LINK_RE);
  if (!match || match.index === undefined)
    return null;
  const before = match.index > 0 ? raw[match.index - 1] : "";
  if (before && /[A-Za-z0-9.-]/.test(before))
    return null;
  let candidate = match[0].replace(/[.,;:!?]+$/, "");
  if (!/^https?:\/\//i.test(candidate))
    candidate = `https://${candidate}`;
  return candidate;
}
var TWITCH_RESERVED = new Set([
  "directory",
  "videos",
  "clips",
  "settings",
  "login",
  "signup",
  "subscriptions",
  "following",
  "search",
  "downloads",
  "turbo",
  "prime",
  "wallet",
  "drops",
  "inventory",
  "friends",
  "messages",
  "popout",
  "embed",
  "moderation",
  "dashboard",
  "schedule",
  "collections"
]);
var KICK_RESERVED = new Set([
  "browse",
  "categories",
  "following",
  "search",
  "dashboard",
  "settings",
  "login",
  "signup",
  "subscriptions",
  "video",
  "videos",
  "clips",
  "chat"
]);
function parseSourceUrl(rawInput) {
  const raw = rawInput.trim();
  if (!raw)
    return { ok: false, error: "Paste a link first, or choose a video from your phone." };
  const candidate = extractLinkCandidate(raw);
  if (!candidate) {
    if (/https?:\/\/|www\.|\.[a-z]{2,}(\/|$)/i.test(raw))
      return {
        ok: false,
        error: "This is not a YouTube, Twitch or Kick link. Paste a link from one of those."
      };
    return {
      ok: false,
      error: "That does not look like a link. In the YouTube/Twitch/Kick app, tap Share, then Copy link, and paste it here."
    };
  }
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: "This link looks incomplete. Copy the full link and paste it again." };
  }
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const seg = url.pathname.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const first = seg[0] ?? "";
  const second = seg[1] ?? "";
  const third = seg[2] ?? "";
  if (host === "youtube.com" || host === "youtu.be" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    let kind = "video";
    let label = "YouTube video";
    if (host === "youtu.be")
      id = first;
    else if (first === "watch")
      id = url.searchParams.get("v") ?? "";
    else if (first === "live") {
      id = second;
      kind = "live";
      label = "YouTube live";
    } else if (first === "shorts") {
      id = second;
      kind = "short";
      label = "YouTube Short";
    } else if (first === "embed" || first === "v")
      id = second;
    else if (first === "clip") {
      id = second;
      kind = "clip";
      label = "YouTube clip";
    } else if (first === "playlist")
      return {
        ok: false,
        error: "This is a playlist link. Open one video from the playlist and paste its link."
      };
    else
      return {
        ok: false,
        error: "This is a YouTube page link, not a video. Open the video, tap Share, then Copy link."
      };
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(id))
      return {
        ok: false,
        error: "No video ID found in this YouTube link. Open the video, tap Share, then Copy link and paste again."
      };
    const normalizedUrl = kind === "live" ? `https://www.youtube.com/live/${id}` : kind === "short" ? `https://www.youtube.com/shorts/${id}` : kind === "clip" ? `https://www.youtube.com/clip/${id}` : `https://www.youtube.com/watch?v=${id}`;
    return { ok: true, platform: "youtube", kind, label, idLabel: `Video ID: ${id}`, normalizedUrl };
  }
  if (host === "twitch.tv" || host === "clips.twitch.tv") {
    if (host === "clips.twitch.tv") {
      if (!first)
        return { ok: false, error: "This Twitch clip link is incomplete. Open the clip and copy its link." };
      return {
        ok: true,
        platform: "twitch",
        kind: "clip",
        label: "Twitch clip",
        idLabel: `Clip: ${first}`,
        normalizedUrl: `https://clips.twitch.tv/${first}`
      };
    }
    if (first === "videos") {
      if (!/^\d+$/.test(second))
        return { ok: false, error: "This Twitch VOD link is incomplete. Open the VOD and copy its link." };
      return {
        ok: true,
        platform: "twitch",
        kind: "vod",
        label: "Twitch VOD",
        idLabel: `VOD ID: ${second}`,
        normalizedUrl: `https://www.twitch.tv/videos/${second}`
      };
    }
    if (second === "clip" && third)
      return {
        ok: true,
        platform: "twitch",
        kind: "clip",
        label: "Twitch clip",
        idLabel: `Channel: ${first}`,
        normalizedUrl: `https://www.twitch.tv/${first}/clip/${third}`
      };
    if (second === "videos")
      return {
        ok: false,
        error: "This is the channel's full video list. Open one VOD and paste its link, or paste just the channel link."
      };
    if (seg.length === 1 && /^[A-Za-z0-9_]{3,25}$/.test(first) && !TWITCH_RESERVED.has(first.toLowerCase()))
      return {
        ok: true,
        platform: "twitch",
        kind: "live",
        label: "Twitch live stream",
        idLabel: `Channel: ${first}`,
        normalizedUrl: `https://www.twitch.tv/${first}`
      };
    return {
      ok: false,
      error: "This Twitch link does not look like a stream or VOD. Open the stream or VOD and copy its link."
    };
  }
  if (host === "kick.com") {
    if (first === "video") {
      if (!/^[A-Za-z0-9-]{6,}$/.test(second))
        return { ok: false, error: "This Kick VOD link is incomplete. Open the VOD and copy its link." };
      return {
        ok: true,
        platform: "kick",
        kind: "vod",
        label: "Kick VOD",
        idLabel: `VOD ID: ${second}`,
        normalizedUrl: `https://kick.com/video/${second}`
      };
    }
    if (second === "videos" && third)
      return {
        ok: true,
        platform: "kick",
        kind: "vod",
        label: "Kick VOD",
        idLabel: `Channel: ${first}`,
        normalizedUrl: `https://kick.com/${first}/videos/${third}`
      };
    if (second === "videos")
      return {
        ok: false,
        error: "This is the channel's full video list. Open one VOD and paste its link, or paste just the channel link."
      };
    if (second === "clips" && third)
      return {
        ok: true,
        platform: "kick",
        kind: "clip",
        label: "Kick clip",
        idLabel: `Channel: ${first}`,
        normalizedUrl: `https://kick.com/${first}/clips/${third}`
      };
    if (seg.length === 1 && /^[A-Za-z0-9_-]{3,30}$/.test(first) && !KICK_RESERVED.has(first.toLowerCase()))
      return {
        ok: true,
        platform: "kick",
        kind: "live",
        label: "Kick live stream",
        idLabel: `Channel: ${first}`,
        normalizedUrl: `https://kick.com/${first}`
      };
    return {
      ok: false,
      error: "This Kick link does not look like a stream or VOD. Open the stream or VOD and copy its link."
    };
  }
  return {
    ok: false,
    error: "Only YouTube, Twitch and Kick links work right now. Paste one of those, or upload a video from your phone."
  };
}
var settingsShape = {
  mode: _enum(["auto", "manual"]),
  clipLengthSec: number2().int().min(15).max(90).default(45),
  clipCount: number2().int().min(1).max(5).default(3),
  manualStartSec: number2().int().min(0).max(86400).optional(),
  manualEndSec: number2().int().min(1).max(86400).optional(),
  layout: layoutSchema.default("gaming_pro"),
  layoutSettings: string2().max(4000).optional(),
  captions: boolean2().default(true),
  captionTemplate: captionTemplateSchema.default("bold-yellow"),
  captionSettings: string2().max(2000).optional(),
  quality: _enum(["data", "fast", "hd"]).default("fast"),
  ranges: array(object({
    startSec: number2().int().min(0).max(86400),
    endSec: number2().int().min(1).max(86400)
  })).max(5).optional(),
  liveBackSec: number2().int().min(0).max(3600).default(0),
  captionLang: _enum(["auto", "english", "hindi", "hinglish"]).default("auto"),
  hookTitle: string2().trim().max(80).optional(),
  hookStyle: _enum(["banner", "lime", "minimal", "none"]).default("banner"),
  hookTemplate: captionTemplateSchema.nullable().optional(),
  hookSettings: string2().max(2000).nullable().optional(),
  watermark: string2().trim().max(40).optional(),
  progressBar: boolean2().default(false),
  normalizeAudio: boolean2().default(true),
  audioMode: _enum(AUDIO_MODES).default("original"),
  audioSettings: string2().max(1000).optional(),
  dubScript: string2().max(20000).optional(),
  punchZoom: boolean2().default(false)
};
function resolveSettings(args) {
  if (args.ranges && args.ranges.length > 0) {
    for (const r of args.ranges) {
      if (r.endSec <= r.startSec || r.endSec - r.startSec < 5 || r.endSec - r.startSec > 180)
        return { error: "Each picked clip must be between 5 seconds and 3 minutes." };
    }
    const first = args.ranges[0];
    return { clipCount: args.ranges.length, clipLengthSec: first.endSec - first.startSec };
  }
  if (args.mode !== "manual")
    return { clipCount: args.clipCount, clipLengthSec: args.clipLengthSec };
  const start = args.manualStartSec;
  const end = args.manualEndSec;
  if (start === undefined || end === undefined || end <= start)
    return { error: "In manual mode, give a valid start and end time (end must be after start)." };
  if (end - start < 5 || end - start > 180)
    return { error: "Keep the clip between 5 seconds and 3 minutes. 30-60s works best for Shorts." };
  return { clipCount: 1, clipLengthSec: end - start };
}
function decodeBase64(input) {
  try {
    const binary = atob(input.replace(/^data:[^;]+;base64,/, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0;i < binary.length; i++)
      bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
function encodeBase64(bytes) {
  let binary = "";
  const chunk = 32768;
  for (let i = 0;i < bytes.length; i += chunk)
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}
function cacheDir(ctx) {
  return process.env.CLIPKARO_CACHE_DIR ?? `/home/hatch/.cache/clipkaro-${ctx.slug}`;
}
async function fetchImageBase64(url, timeoutMs = 3000) {
  if (!url || !/^https?:\/\//i.test(url))
    return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok)
      return null;
    const type = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0].trim();
    if (!type.startsWith("image/"))
      return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > 300 * 1024)
      return null;
    return { base64: encodeBase64(bytes), mimeType: type };
  } catch {
    return null;
  }
}
async function fetchThumbnail(ctx, url) {
  if (!url)
    return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok)
      return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    if (!type.startsWith("image/"))
      return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > 4 * 1024 * 1024)
      return null;
    const key = `thumbs/${crypto.randomUUID()}.jpg`;
    await ctx.blobs.put(key, bytes, { contentType: type });
    return key;
  } catch {
    return null;
  }
}
async function suggestHookAndCaption(ctx, input) {
  if (!input.title && !input.userHook)
    return { hook: null, caption: null };
  try {
    const out = await ctx.inference.complete([
      "A vertical 9:16 short clip is being made from a long video.",
      input.title ? `Video title: "${input.title}"` : "",
      input.author ? `Creator: ${input.author}` : "",
      input.userHook ? `Hook given by the user: "${input.userHook}"` : "",
      "Write: (1) a short punchy hook title in English, max 7 words, shown as big text on the clip; (2) a copy-paste ready SEO caption in English for an Indian audience: 2-3 short lines, one engagement question, and exactly 5 relevant hashtags at the end. Do not invent anything that is not in the title."
    ].filter(Boolean).join(`
`), {
      schema: object({ hook: string2(), caption: string2() }),
      timeout_secs: 25
    });
    return { hook: out.hook.trim() || null, caption: out.caption.trim() || null };
  } catch {
    return { hook: null, caption: null };
  }
}
var createJobResponse = object({
  ok: boolean2(),
  jobId: number2().nullable(),
  error: string2().nullable()
});
async function insertJob(ctx, input) {
  const db = ctx.db();
  const args = input.settings;
  const hookTitle = args.hookTitle?.trim() ? args.hookTitle.trim() : null;
  const [job] = await db.insert(jobs).values({
    deviceId: input.deviceId,
    accessToken: crypto.randomUUID(),
    sourceUrl: input.sourceUrl,
    platform: input.platform,
    sourceKind: input.sourceKind,
    sourceTitle: input.sourceTitle,
    sourceAuthor: null,
    thumbnailBlobKey: null,
    sourceBlobKey: input.sourceBlobKey,
    sourceCachePath: input.sourceCachePath,
    sourceDurationSec: input.sourceDurationSec,
    mode: args.mode,
    clipLengthSec: input.clipLengthSec,
    clipCount: input.clipCount,
    manualStartSec: args.mode === "manual" ? args.manualStartSec ?? null : null,
    manualEndSec: args.mode === "manual" ? args.manualEndSec ?? null : null,
    layout: args.layout,
    layoutSettings: args.layoutSettings ?? null,
    captions: args.captions,
    captionTemplate: args.captionTemplate,
    captionSettings: args.captionSettings ?? null,
    quality: args.quality,
    liveBackSec: args.liveBackSec ?? 0,
    captionLang: normalizeCaptionLang(args.captionLang),
    hookTitle,
    hookStyle: args.hookStyle,
    hookTemplate: args.hookTemplate ?? null,
    hookSettings: args.hookSettings ?? null,
    watermark: args.watermark?.trim() ? args.watermark.trim() : null,
    progressBar: args.progressBar,
    normalizeAudio: args.normalizeAudio,
    audioMode: validAudioMode(args.audioMode) ?? "original",
    audioSettings: args.audioSettings ?? null,
    punchZoom: args.punchZoom,
    stage: "Queued",
    progressPct: 0,
    status: "queued",
    statusNote: "Job created. Processing is starting now."
  }).returning();
  if (!job)
    throw new Error("The job could not be saved. Please try again.");
  const slots = Array.from({ length: input.clipCount }, (_, i) => {
    const range = args.ranges?.[i];
    return {
      jobId: job.id,
      slotIndex: i,
      title: null,
      hook: hookTitle,
      startSec: range ? range.startSec : args.mode === "manual" ? args.manualStartSec ?? null : null,
      endSec: range ? range.endSec : args.mode === "manual" ? args.manualEndSec ?? null : null,
      status: "queued",
      stage: "Queued",
      audioMode: validAudioMode(args.audioMode) ?? "original",
      audioSettings: args.audioSettings ?? null,
      dubScript: i === 0 && (validAudioMode(args.audioMode) === "hindi" || validAudioMode(args.audioMode) === "english") ? args.dubScript ?? null : null
    };
  });
  await db.insert(clips).values(slots);
  ctx.invalidateQueries();
  return job;
}
function pickMoments(input) {
  const { durationSec, clipLengthSec, count } = input;
  const len = Math.min(clipLengthSec, Math.max(10, durationSec));
  const latestStart = Math.max(0, durationSec - len);
  const introSkip = Math.min(30, durationSec * 0.03);
  const scoreAt = (start) => {
    const end = start + len;
    let score = 0;
    let heat = 0;
    let heatSpan = 0;
    for (const h of input.heatmap) {
      const overlap = Math.min(end, h.end) - Math.max(start, h.start);
      if (overlap > 0) {
        heat += h.value * overlap;
        heatSpan += overlap;
      }
    }
    if (heatSpan > 0)
      score += heat / heatSpan * 100;
    let words = 0;
    for (const cue of input.cues) {
      if (cue.end >= start && cue.start <= end)
        words += cue.text.split(/\s+/).length;
    }
    score += Math.min(30, words / Math.max(1, len) * 8);
    for (const ch of input.chapters) {
      if (Math.abs(ch.start - start) < 8)
        score += 12;
    }
    score += Math.max(0, 6 - start / Math.max(1, durationSec) * 6);
    return score;
  };
  const candidates = [];
  const step = Math.max(5, Math.floor(len / 6));
  for (let s = introSkip;s <= latestStart; s += step)
    candidates.push({ start: Math.round(s), score: scoreAt(s) });
  if (candidates.length === 0)
    candidates.push({ start: 0, score: 0 });
  candidates.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= count)
      break;
    const overlaps = picked.some((p) => cand.start < p.end && cand.start + len > p.start);
    if (overlaps)
      continue;
    const chapter = [...input.chapters].reverse().find((c) => c.start <= cand.start + 5);
    const firstCue = input.cues.find((c) => c.start >= cand.start && c.start < cand.start + len);
    picked.push({
      start: cand.start,
      end: Math.min(durationSec, cand.start + len),
      title: chapter?.title || (firstCue ? firstCue.text.slice(0, 80) : null)
    });
  }
  if (picked.length < count && durationSec >= len * 2) {
    for (let s = 0;s <= latestStart && picked.length < count; s += len) {
      if (!picked.some((p) => s < p.end && s + len > p.start))
        picked.push({ start: s, end: s + len, title: null });
    }
  }
  return picked;
}
function cuesForRange(cues, start, end) {
  const mapped = cues.filter((c) => c.end > start && c.start < end).map((c) => ({
    start: Math.max(0, c.start - start),
    end: Math.min(end - start, c.end - start),
    text: c.text
  })).filter((c) => c.end > c.start).sort((a, b) => a.start - b.start);
  for (let i = 0;i < mapped.length - 1; i++) {
    const next = mapped[i + 1];
    if (mapped[i].end > next.start)
      mapped[i].end = next.start;
  }
  return mapped.filter((c) => c.end > c.start + 0.05);
}
var PART_SEC = { data: 20, fast: 20, hd: 15 };
async function setJobProgress(ctx, jobId, stage, progressPct, note) {
  const db = ctx.db();
  await db.update(jobs).set({
    stage,
    progressPct: Math.round(Math.min(100, Math.max(0, progressPct))),
    ...note ? { statusNote: note } : {},
    updatedAt: new Date
  }).where(eq(jobs.id, jobId));
  ctx.invalidateQueries();
}
async function isCancelled(ctx, jobId) {
  const db = ctx.db();
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  return job?.status === "failed" && (job.statusNote ?? "").startsWith("Cancelled");
}
async function recomputeJobStatus(ctx, jobId) {
  const db = ctx.db();
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job)
    return true;
  if (await isCancelled(ctx, jobId))
    return true;
  const jobClips = await db.select().from(clips).where(eq(clips.jobId, jobId));
  if (jobClips.length === 0)
    return true;
  const ready = jobClips.filter((c) => c.status === "ready").length;
  const attention = jobClips.filter((c) => c.status === "needs_attention" || c.status === "failed").length;
  const elapsed = job.startedAt != null ? Math.max(1, Math.round((Date.now() - job.startedAt.getTime()) / 1000)) : null;
  const elapsedText = elapsed ? ` Finished in ${elapsed >= 60 ? `${Math.floor(elapsed / 60)}m ${elapsed % 60}s` : `${elapsed}s`}.` : "";
  let status = null;
  let note = null;
  let stage = null;
  if (ready === jobClips.length) {
    status = "ready";
    stage = "Ready";
    note = `${ready} clip${ready === 1 ? " is" : "s are"} ready. Play or download from My clips.${elapsedText}`;
  } else if (ready > 0 && ready + attention === jobClips.length) {
    status = "needs_attention";
    stage = "Partly ready";
    note = `${ready}/${jobClips.length} clips are ready. The rest hit a problem. Tap Retry to try the remaining clips again.${elapsedText}`;
  } else if (attention === jobClips.length) {
    status = "needs_attention";
    stage = "Needs attention";
    note = "The clips could not be made. Check the reason below, then tap Retry or try another link.";
  }
  if (status) {
    await db.update(jobs).set({
      status,
      statusNote: note,
      stage,
      progressPct: status === "ready" ? 100 : job.progressPct,
      finishedAt: new Date,
      updatedAt: new Date
    }).where(eq(jobs.id, jobId));
    ctx.invalidateQueries();
    return true;
  }
  return false;
}
function parseStringArray(raw) {
  if (!raw)
    return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function clipCues(clip) {
  const start = clip.startSec ?? 0;
  const end = clip.endSec ?? start + 45;
  let timed = [];
  try {
    timed = clip.captionCues ? JSON.parse(clip.captionCues) : [];
  } catch {
    timed = [];
  }
  timed = timed.filter((c) => c.text?.trim() && c.end > c.start).sort((a, b) => a.start - b.start);
  for (let i = 0;i < timed.length - 1; i++) {
    const next = timed[i + 1];
    if (timed[i].end > next.start)
      timed[i].end = next.start;
  }
  timed = timed.filter((c) => c.end > c.start + 0.05);
  if (clip.captionText && clip.captionText.trim()) {
    const lines = clip.captionText.split(`
`).map((l) => l.trim()).filter(Boolean);
    const generated = timed.map((c) => c.text.trim()).join(`
`);
    const edited = lines.join(`
`) !== generated;
    if (lines.length > 0 && (timed.length === 0 || edited)) {
      const dur = end - start;
      return lines.map((text, i) => ({
        start: dur * i / lines.length,
        end: dur * (i + 1) / lines.length,
        text
      }));
    }
  }
  return timed;
}
function normalizeCaptionLang(raw) {
  return raw === "english" || raw === "hindi" || raw === "hinglish" ? raw : "auto";
}
function devaCount(text) {
  return (text.match(/[\u0900-\u097F]/g) ?? []).length;
}
function latinCount(text) {
  return (text.match(/[A-Za-z]/g) ?? []).length;
}
function isDevaDominant(text) {
  const d = devaCount(text);
  return d > 0 && d / Math.max(1, d + latinCount(text)) > 0.5;
}
var HINGLISH_WORDS = new Set([
  "hai",
  "hain",
  "nahi",
  "nhi",
  "bhai",
  "yaar",
  "kya",
  "kyun",
  "kyon",
  "kaise",
  "kab",
  "kahan",
  "yahan",
  "wahan",
  "abhi",
  "kabhi",
  "bhi",
  "aur",
  "lekin",
  "matlab",
  "wala",
  "wali",
  "wale",
  "karo",
  "kar",
  "karna",
  "karke",
  "hoga",
  "hogi",
  "hota",
  "hoti",
  "tha",
  "thi",
  "the",
  "raha",
  "rahi",
  "rahe",
  "gaya",
  "gayi",
  "aao",
  "aaya",
  "aayi",
  "jao",
  "chalo",
  "dekho",
  "suno",
  "bolo",
  "batao",
  "samajh",
  "samjha",
  "accha",
  "achha",
  "theek",
  "bahut",
  "bohot",
  "thoda",
  "zyada",
  "chahiye",
  "mujhe",
  "tumhe",
  "tum",
  "aap",
  "hum",
  "mera",
  "meri",
  "tera",
  "teri",
  "uska",
  "uski",
  "iska",
  "iski",
  "yeh",
  "ye",
  "woh",
  "wo",
  "toh",
  "to",
  "bhi",
  "hi",
  "na",
  "arre",
  "are",
  "oho",
  "wah",
  "mast",
  "scene",
  "jaldi",
  "ruk",
  "ruko",
  "mar",
  "mara",
  "maar",
  "khel",
  "khelo",
  "jeet",
  "haar",
  "paise",
  "paisa",
  "dost",
  "log",
  "ladka",
  "ladki",
  "ghar",
  "paani",
  "khana",
  "aaj",
  "kal",
  "raat",
  "subah",
  "din",
  "saal",
  "baar",
  "phir",
  "fir",
  "agar",
  "jab",
  "tab",
  "kyunki",
  "isliye",
  "warna",
  "shayad",
  "bilkul",
  "sahi",
  "galat",
  "bada",
  "chota",
  "naya",
  "purana",
  "pehle",
  "baad",
  "saath",
  "bina",
  "liye",
  "kuch",
  "sab",
  "koi",
  "kisi",
  "har",
  "ek",
  "do",
  "teen",
  "chaar",
  "paanch",
  "das",
  "sau",
  "hazaar",
  "lakh",
  "crore",
  "rupee",
  "rupaye",
  "bhaiya",
  "didi",
  "papa",
  "mummy",
  "beta",
  "beti",
  "naam",
  "kaam",
  "baat",
  "baatein",
  "tarah",
  "jaisa",
  "jaisi",
  "aisa",
  "aisi",
  "waisa",
  "itna",
  "itni",
  "kitna",
  "kitni",
  "utna",
  "apna",
  "apni",
  "khud",
  "dusra",
  "dusri",
  "pehla",
  "pehli",
  "akhri",
  "zaroor",
  "pakka",
  "sach",
  "jhooth",
  "galti",
  "dhyaan",
  "khatam",
  "shuru",
  "band",
  "khula",
  "andar",
  "bahar",
  "upar",
  "neeche",
  "aage",
  "peeche",
  "paas",
  "door",
  "idhar",
  "udhar",
  "kidhar",
  "jis",
  "jiska"
]);
var ENGLISH_WORDS = new Set([
  "the",
  "is",
  "are",
  "was",
  "were",
  "you",
  "your",
  "this",
  "that",
  "with",
  "from",
  "have",
  "has",
  "had",
  "will",
  "would",
  "can",
  "could",
  "should",
  "what",
  "when",
  "where",
  "which",
  "who",
  "how",
  "why",
  "all",
  "any",
  "but",
  "not",
  "for",
  "and",
  "or",
  "if",
  "then",
  "than",
  "too",
  "very",
  "just",
  "now",
  "here",
  "there",
  "come",
  "go",
  "going",
  "get",
  "got",
  "see",
  "look",
  "know",
  "think",
  "want",
  "need",
  "make",
  "take",
  "give",
  "tell",
  "say",
  "said",
  "one",
  "two",
  "first",
  "last",
  "new",
  "good",
  "great",
  "amazing",
  "guys",
  "bro",
  "please",
  "thanks",
  "thank",
  "welcome",
  "video",
  "today",
  "let",
  "lets",
  "we",
  "they",
  "he",
  "she",
  "it",
  "its",
  "my",
  "me",
  "him",
  "her",
  "them",
  "us",
  "about",
  "into",
  "over",
  "after",
  "before",
  "because",
  "really",
  "actually",
  "literally",
  "oh",
  "wow",
  "yeah",
  "yes",
  "no",
  "okay",
  "right",
  "left",
  "back",
  "down",
  "up",
  "out"
]);
function classifyCueText(text) {
  if (isDevaDominant(text))
    return "deva";
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length === 0)
    return devaCount(text) > 0 ? "deva" : "neutral";
  let hi = 0;
  let en = 0;
  for (const w of words) {
    if (HINGLISH_WORDS.has(w))
      hi += 1;
    if (ENGLISH_WORDS.has(w))
      en += 1;
  }
  if (hi > 0 && hi >= en)
    return "hinglish";
  if (en > 0)
    return "english";
  return hi > 0 ? "hinglish" : "english";
}
var DEVA_WORD_OVERRIDES = {
  "\u0939\u0948": "hai",
  "\u0939\u0948\u0902": "hain",
  "\u0928\u0939\u0940\u0902": "nahi",
  "\u092E\u0948\u0902": "main",
  "\u092E\u0947\u0902": "mein",
  "\u0928\u0947": "ne",
  "\u0915\u094B": "ko",
  "\u0938\u0947": "se",
  "\u092A\u0930": "par",
  "\u0914\u0930": "aur",
  "\u092D\u0940": "bhi",
  "\u0924\u094B": "toh",
  "\u0915\u094D\u092F\u093E": "kya",
  "\u0915\u094D\u092F\u094B\u0902": "kyun",
  "\u0915\u0948\u0938\u0947": "kaise",
  "\u0915\u092C": "kab",
  "\u0915\u0939\u093E\u0901": "kahan",
  "\u092F\u0939\u093E\u0901": "yahan",
  "\u0935\u0939\u093E\u0901": "wahan",
  "\u0905\u092D\u0940": "abhi",
  "\u0915\u092D\u0940": "kabhi",
  "\u092D\u093E\u0908": "bhai",
  "\u092F\u093E\u0930": "yaar",
  "\u0905\u091A\u094D\u091B\u093E": "accha",
  "\u0920\u0940\u0915": "theek",
  "\u092C\u0939\u0941\u0924": "bahut",
  "\u0925\u094B\u0921\u093C\u093E": "thoda",
  "\u091C\u093C\u094D\u092F\u093E\u0926\u093E": "zyada",
  "\u091C\u094D\u092F\u093E\u0926\u093E": "zyada",
  "\u091A\u093E\u0939\u093F\u090F": "chahiye",
  "\u0935\u093E\u0932\u093E": "wala",
  "\u0935\u093E\u0932\u0940": "wali",
  "\u0935\u093E\u0932\u0947": "wale",
  "\u0935\u093E\u0939": "wah",
  "\u0935\u094B": "wo",
  "\u0935\u0939": "woh",
  "\u092F\u0939": "yeh",
  "\u092F\u0947": "ye",
  "\u0905\u0930\u0947": "arre",
  "\u092E\u0941\u091D\u0947": "mujhe",
  "\u0924\u0941\u092E\u094D\u0939\u0947\u0902": "tumhe",
  "\u0924\u0941\u092E": "tum",
  "\u0906\u092A": "aap",
  "\u0939\u092E": "hum",
  "\u092E\u0947\u0930\u093E": "mera",
  "\u092E\u0947\u0930\u0940": "meri",
  "\u0924\u0947\u0930\u093E": "tera",
  "\u0909\u0938\u0915\u093E": "uska",
  "\u0907\u0938\u0915\u093E": "iska",
  "\u0932\u0947\u0915\u093F\u0928": "lekin",
  "\u092E\u0924\u0932\u092C": "matlab",
  "\u091C\u0932\u094D\u0926\u0940": "jaldi",
  "\u092E\u0938\u094D\u0924": "mast",
  "\u0926\u0947\u0916\u094B": "dekho",
  "\u0938\u0941\u0928\u094B": "suno",
  "\u091A\u0932\u094B": "chalo",
  "\u0906\u0913": "aao",
  "\u091C\u093E\u0913": "jao",
  "\u0915\u0930\u094B": "karo",
  "\u0939\u094B\u0917\u093E": "hoga",
  "\u0939\u094B\u0924\u093E": "hota",
  "\u0930\u0939\u093E": "raha",
  "\u0917\u092F\u093E": "gaya",
  "\u0906\u092F\u093E": "aaya",
  "\u0938\u092E\u091D": "samajh",
  "\u0938\u092E\u091D\u093E": "samjha",
  "\u092A\u0948\u0938\u0947": "paise",
  "\u0932\u0921\u093C\u0915\u093E": "ladka",
  "\u0932\u0921\u093C\u0915\u0940": "ladki",
  "\u0918\u0930": "ghar",
  "\u0906\u091C": "aaj",
  "\u0915\u0932": "kal",
  "\u0930\u093E\u0924": "raat",
  "\u0926\u093F\u0928": "din",
  "\u092B\u093F\u0930": "phir",
  "\u0905\u0917\u0930": "agar",
  "\u091C\u092C": "jab",
  "\u0924\u092C": "tab",
  "\u0915\u094D\u092F\u094B\u0902\u0915\u093F": "kyunki",
  "\u0907\u0938\u0932\u093F\u090F": "isliye",
  "\u092C\u093F\u0932\u094D\u0915\u0941\u0932": "bilkul",
  "\u0938\u0939\u0940": "sahi",
  "\u092A\u0939\u0932\u0947": "pehle",
  "\u092C\u093E\u0926": "baad",
  "\u0938\u093E\u0925": "saath",
  "\u092C\u093F\u0928\u093E": "bina",
  "\u0932\u093F\u090F": "liye",
  "\u0915\u0941\u091B": "kuch",
  "\u0938\u092C": "sab",
  "\u0915\u094B\u0908": "koi",
  "\u0915\u093F\u0924\u0928\u093E": "kitna",
  "\u0907\u0924\u0928\u093E": "itna",
  "\u0905\u092A\u0928\u093E": "apna",
  "\u0916\u0941\u0926": "khud",
  "\u091C\u093C\u0930\u0942\u0930": "zaroor",
  "\u091C\u0930\u0942\u0930": "zaroor",
  "\u092A\u0915\u094D\u0915\u093E": "pakka",
  "\u0938\u091A": "sach",
  "\u0916\u0924\u094D\u092E": "khatam",
  "\u0936\u0941\u0930\u0942": "shuru",
  "\u0905\u0902\u0926\u0930": "andar",
  "\u092C\u093E\u0939\u0930": "bahar",
  "\u090A\u092A\u0930": "upar",
  "\u0928\u0940\u091A\u0947": "neeche",
  "\u0906\u0917\u0947": "aage",
  "\u092A\u0940\u091B\u0947": "peeche",
  "\u092A\u093E\u0938": "paas",
  "\u0926\u0942\u0930": "door",
  "\u0907\u0927\u0930": "idhar",
  "\u0909\u0927\u0930": "udhar",
  "\u0915\u093F\u0927\u0930": "kidhar",
  "\u0915\u094C\u0928": "kaun",
  "\u0915\u093F\u0938": "kis",
  "\u091C\u093F\u0938": "jis",
  "\u0910\u0938\u093E": "aisa",
  "\u091C\u0948\u0938\u093E": "jaisa",
  "\u0935\u0948\u0938\u093E": "waisa",
  "\u0924\u0930\u0940\u0915\u093E": "tarika",
  "\u092C\u093E\u0924": "baat",
  "\u0915\u093E\u092E": "kaam",
  "\u0928\u093E\u092E": "naam",
  "\u0932\u094B\u0917": "log",
  "\u0926\u094B\u0938\u094D\u0924": "dost",
  "\u092C\u0947\u091F\u093E": "beta",
  "\u092C\u0947\u091F\u0940": "beti",
  "\u092A\u093E\u092A\u093E": "papa",
  "\u0915\u094D\u092F\u093E-\u0915\u094D\u092F\u093E": "kya-kya",
  "\u0927\u0940\u0930\u0947": "dheere",
  "\u0930\u0941\u0915\u094B": "ruko",
  "\u092C\u094B\u0932\u094B": "bolo",
  "\u092C\u0924\u093E\u0913": "batao",
  "\u0916\u0947\u0932\u094B": "khelo",
  "\u091C\u0940\u0924": "jeet",
  "\u0939\u093E\u0930": "haar",
  "\u092E\u093E\u0930\u093E": "mara",
  "\u092E\u093E\u0930": "maar",
  "\u0915\u094D\u092F\u093E?": "kya?",
  "\u0939\u093F\u0928\u094D\u0926\u0940": "hindi",
  "\u0939\u093F\u0902\u0926\u0940": "hindi",
  "\u092D\u093E\u0930\u0924": "bharat",
  "\u0936\u0941\u0915\u094D\u0930\u093F\u092F\u093E": "shukriya",
  "\u0938\u0940\u0928": "scene",
  "\u0930\u0941\u092A\u092F\u0947": "rupaye",
  "\u0938\u0930\u0915\u093E\u0930": "sarkar",
  "\u0906\u0926\u092E\u0940": "aadmi",
  "\u0936\u0939\u0930": "sheher",
  "\u0936\u094D\u0930\u0940": "shri",
  "\u0927\u0928\u094D\u092F\u0935\u093E\u0926": "dhanyavaad",
  "\u0928\u092E\u0938\u094D\u0924\u0947": "namaste"
};
var DEVA_CONSONANTS = {
  "\u0915": "k",
  "\u0916": "kh",
  "\u0917": "g",
  "\u0918": "gh",
  "\u0919": "ng",
  "\u091A": "ch",
  "\u091B": "chh",
  "\u091C": "j",
  "\u091D": "jh",
  "\u091E": "ny",
  "\u091F": "t",
  "\u0920": "th",
  "\u0921": "d",
  "\u0922": "dh",
  "\u0923": "n",
  "\u0924": "t",
  "\u0925": "th",
  "\u0926": "d",
  "\u0927": "dh",
  "\u0928": "n",
  "\u092A": "p",
  "\u092B": "ph",
  "\u092C": "b",
  "\u092D": "bh",
  "\u092E": "m",
  "\u092F": "y",
  "\u0930": "r",
  "\u0932": "l",
  "\u0935": "v",
  "\u0936": "sh",
  "\u0937": "sh",
  "\u0938": "s",
  "\u0939": "h",
  "\u0915\u093C": "q",
  "\u0916\u093C": "kh",
  "\u0917\u093C": "g",
  "\u091C\u093C": "z",
  "\u0921\u093C": "d",
  "\u0922\u093C": "dh",
  "\u092B\u093C": "f",
  "\u092F\u093C": "y"
};
var DEVA_VOWELS = {
  "\u0905": "a",
  "\u0906": "aa",
  "\u0907": "i",
  "\u0908": "ee",
  "\u0909": "u",
  "\u090A": "oo",
  "\u090B": "ri",
  "\u090F": "e",
  "\u0910": "ai",
  "\u0913": "o",
  "\u0914": "au",
  "\u0911": "o",
  "\u090D": "e",
  "\u090E": "e",
  "\u0912": "o"
};
var DEVA_MATRAS = {
  "\u093E": "aa",
  "\u093F": "i",
  "\u0940": "ee",
  "\u0941": "u",
  "\u0942": "oo",
  "\u0943": "ri",
  "\u0947": "e",
  "\u0948": "ai",
  "\u094B": "o",
  "\u094C": "au",
  "\u0949": "o",
  "\u0945": "e",
  "\u0946": "e",
  "\u094A": "o"
};
var DEVA_DIGITS = {
  "\u0966": "0",
  "\u0967": "1",
  "\u0968": "2",
  "\u0969": "3",
  "\u096A": "4",
  "\u096B": "5",
  "\u096C": "6",
  "\u096D": "7",
  "\u096E": "8",
  "\u096F": "9"
};
function devaWordToRoman(word) {
  const override = DEVA_WORD_OVERRIDES[word];
  if (override)
    return override;
  const chars = [...word];
  const out = [];
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    if (DEVA_DIGITS[ch]) {
      out.push({ roman: DEVA_DIGITS[ch], schwa: false, consonant: false });
      i += 1;
      continue;
    }
    if (DEVA_VOWELS[ch]) {
      out.push({ roman: DEVA_VOWELS[ch], schwa: false, consonant: false });
      i += 1;
      continue;
    }
    let cons = ch;
    if (chars[i + 1] === "\u093C") {
      cons = ch + "\u093C";
      i += 1;
    }
    const base = DEVA_CONSONANTS[cons] ?? DEVA_CONSONANTS[ch];
    if (base === undefined) {
      if (ch === "\u0902" || ch === "\u0901") {
        const prev = out[out.length - 1];
        if (prev)
          prev.roman += "n";
      } else if (ch === "\u0903") {
        const prev = out[out.length - 1];
        if (prev)
          prev.roman += "h";
      } else if (ch === "\u0964" || ch === "\u0965") {
        out.push({ roman: ".", schwa: false, consonant: false });
      } else if (ch !== "\u094D" && ch !== "\u093C") {
        out.push({ roman: ch, schwa: false, consonant: false });
      }
      i += 1;
      continue;
    }
    i += 1;
    const next = chars[i];
    const afterHalant = chars[i + 1];
    if (next === "\u094D" && afterHalant) {
      const pair = `${ch}${afterHalant}`;
      const special = {
        "\u091C\u091E": "gy",
        "\u0915\u0937": "ksh",
        "\u0924\u0930": "tr",
        "\u0936\u0930": "shr"
      };
      if (special[pair]) {
        i += 2;
        const matra = DEVA_MATRAS[chars[i] ?? ""];
        if (matra) {
          out.push({ roman: special[pair] + matra, schwa: false, consonant: true });
          i += 1;
        } else if (chars[i] === "\u094D") {
          out.push({ roman: special[pair], schwa: false, consonant: true });
        } else {
          out.push({ roman: special[pair] + "a", schwa: true, consonant: true });
        }
        continue;
      }
    }
    if (next === "\u094D") {
      out.push({ roman: base, schwa: false, consonant: true });
      i += 1;
      continue;
    }
    const matra = next ? DEVA_MATRAS[next] : undefined;
    if (matra) {
      let roman = base + matra;
      i += 1;
      if (chars[i] === "\u0902" || chars[i] === "\u0901") {
        roman += "n";
        i += 1;
      } else if (chars[i] === "\u0903") {
        roman += "h";
        i += 1;
      }
      out.push({ roman, schwa: false, consonant: true });
      continue;
    }
    let roman = base + "a";
    if (chars[i] === "\u0902" || chars[i] === "\u0901") {
      roman = base + "an";
      out.push({ roman, schwa: false, consonant: true });
      i += 1;
      continue;
    }
    if (chars[i] === "\u0903") {
      roman = base + "ah";
      out.push({ roman, schwa: false, consonant: true });
      i += 1;
      continue;
    }
    out.push({ roman, schwa: true, consonant: true });
  }
  for (let k = 0;k < out.length; k++) {
    const a = out[k];
    if (!a.schwa)
      continue;
    const isLast = k === out.length - 1;
    const nextA = out[k + 1];
    if (isLast) {
      if (out.length > 1)
        a.roman = a.roman.slice(0, -1);
    } else if (k > 0 && nextA && nextA.consonant && !nextA.schwa && /[aeiou]$/.test(nextA.roman)) {
      a.roman = a.roman.slice(0, -1);
    }
  }
  let roman = out.map((a) => a.roman).join("");
  if (roman.length > 3)
    roman = roman.replace(/(aa|ee|oo)$/, (m) => m[0]);
  return roman;
}
function devanagariToRoman(text) {
  return text.replace(/[\u0900-\u097F]+/g, (run) => {
    return run.split(/(\u0964|\u0965)/).map((part) => part === "\u0964" || part === "\u0965" ? "." : devaWordToRoman(part)).join("");
  });
}
var ROMAN_WORD_OVERRIDES = {
  hai: "\u0939\u0948",
  hain: "\u0939\u0948\u0902",
  nahi: "\u0928\u0939\u0940\u0902",
  main: "\u092E\u0948\u0902",
  mein: "\u092E\u0947\u0902",
  ne: "\u0928\u0947",
  ko: "\u0915\u094B",
  se: "\u0938\u0947",
  par: "\u092A\u0930",
  aur: "\u0914\u0930",
  bhi: "\u092D\u0940",
  toh: "\u0924\u094B",
  kya: "\u0915\u094D\u092F\u093E",
  kyun: "\u0915\u094D\u092F\u094B\u0902",
  kaise: "\u0915\u0948\u0938\u0947",
  kab: "\u0915\u092C",
  kahan: "\u0915\u0939\u093E\u0901",
  yahan: "\u092F\u0939\u093E\u0901",
  wahan: "\u0935\u0939\u093E\u0901",
  abhi: "\u0905\u092D\u0940",
  kabhi: "\u0915\u092D\u0940",
  bhai: "\u092D\u093E\u0908",
  yaar: "\u092F\u093E\u0930",
  accha: "\u0905\u091A\u094D\u091B\u093E",
  achha: "\u0905\u091A\u094D\u091B\u093E",
  theek: "\u0920\u0940\u0915",
  bahut: "\u092C\u0939\u0941\u0924",
  thoda: "\u0925\u094B\u0921\u093C\u093E",
  zyada: "\u091C\u093C\u094D\u092F\u093E\u0926\u093E",
  chahiye: "\u091A\u093E\u0939\u093F\u090F",
  wala: "\u0935\u093E\u0932\u093E",
  wali: "\u0935\u093E\u0932\u0940",
  wale: "\u0935\u093E\u0932\u0947",
  wah: "\u0935\u093E\u0939",
  wo: "\u0935\u094B",
  woh: "\u0935\u0939",
  yeh: "\u092F\u0939",
  ye: "\u092F\u0947",
  arre: "\u0905\u0930\u0947",
  mujhe: "\u092E\u0941\u091D\u0947",
  tumhe: "\u0924\u0941\u092E\u094D\u0939\u0947\u0902",
  tum: "\u0924\u0941\u092E",
  aap: "\u0906\u092A",
  hum: "\u0939\u092E",
  mera: "\u092E\u0947\u0930\u093E",
  meri: "\u092E\u0947\u0930\u0940",
  tera: "\u0924\u0947\u0930\u093E",
  uska: "\u0909\u0938\u0915\u093E",
  iska: "\u0907\u0938\u0915\u093E",
  lekin: "\u0932\u0947\u0915\u093F\u0928",
  matlab: "\u092E\u0924\u0932\u092C",
  jaldi: "\u091C\u0932\u094D\u0926\u0940",
  mast: "\u092E\u0938\u094D\u0924",
  dekho: "\u0926\u0947\u0916\u094B",
  suno: "\u0938\u0941\u0928\u094B",
  chalo: "\u091A\u0932\u094B",
  aao: "\u0906\u0913",
  jao: "\u091C\u093E\u0913",
  karo: "\u0915\u0930\u094B",
  hoga: "\u0939\u094B\u0917\u093E",
  hota: "\u0939\u094B\u0924\u093E",
  raha: "\u0930\u0939\u093E",
  gaya: "\u0917\u092F\u093E",
  aaya: "\u0906\u092F\u093E",
  samajh: "\u0938\u092E\u091D",
  samjha: "\u0938\u092E\u091D\u093E",
  paise: "\u092A\u0948\u0938\u0947",
  ladka: "\u0932\u0921\u093C\u0915\u093E",
  ladki: "\u0932\u0921\u093C\u0915\u0940",
  ghar: "\u0918\u0930",
  aaj: "\u0906\u091C",
  kal: "\u0915\u0932",
  raat: "\u0930\u093E\u0924",
  din: "\u0926\u093F\u0928",
  phir: "\u092B\u093F\u0930",
  agar: "\u0905\u0917\u0930",
  jab: "\u091C\u092C",
  tab: "\u0924\u092C",
  kyunki: "\u0915\u094D\u092F\u094B\u0902\u0915\u093F",
  isliye: "\u0907\u0938\u0932\u093F\u090F",
  bilkul: "\u092C\u093F\u0932\u094D\u0915\u0941\u0932",
  sahi: "\u0938\u0939\u0940",
  pehle: "\u092A\u0939\u0932\u0947",
  baad: "\u092C\u093E\u0926",
  saath: "\u0938\u093E\u0925",
  bina: "\u092C\u093F\u0928\u093E",
  liye: "\u0932\u093F\u090F",
  kuch: "\u0915\u0941\u091B",
  sab: "\u0938\u092C",
  koi: "\u0915\u094B\u0908",
  kitna: "\u0915\u093F\u0924\u0928\u093E",
  itna: "\u0907\u0924\u0928\u093E",
  apna: "\u0905\u092A\u0928\u093E",
  khud: "\u0916\u0941\u0926",
  zaroor: "\u091C\u093C\u0930\u0942\u0930",
  pakka: "\u092A\u0915\u094D\u0915\u093E",
  sach: "\u0938\u091A",
  khatam: "\u0916\u0924\u094D\u092E",
  shuru: "\u0936\u0941\u0930\u0942",
  andar: "\u0905\u0902\u0926\u0930",
  bahar: "\u092C\u093E\u0939\u0930",
  upar: "\u090A\u092A\u0930",
  neeche: "\u0928\u0940\u091A\u0947",
  aage: "\u0906\u0917\u0947",
  peeche: "\u092A\u0940\u091B\u0947",
  paas: "\u092A\u093E\u0938",
  door: "\u0926\u0942\u0930",
  idhar: "\u0907\u0927\u0930",
  udhar: "\u0909\u0927\u0930",
  kidhar: "\u0915\u093F\u0927\u0930",
  kaun: "\u0915\u094C\u0928",
  hindi: "\u0939\u093F\u0902\u0926\u0940",
  bharat: "\u092D\u093E\u0930\u0924",
  shukriya: "\u0936\u0941\u0915\u094D\u0930\u093F\u092F\u093E",
  namaste: "\u0928\u092E\u0938\u094D\u0924\u0947",
  scene: "\u0938\u0940\u0928",
  bro: "\u092C\u094D\u0930\u094B",
  game: "\u0917\u0947\u092E",
  band: "\u092C\u0902\u0926",
  darwaza: "\u0926\u0930\u0935\u093E\u091C\u093C\u093E",
  aisa: "\u0910\u0938\u093E",
  karna: "\u0915\u0930\u0928\u093E",
  bola: "\u092C\u094B\u0932\u093E",
  pata: "\u092A\u0924\u093E",
  baat: "\u092C\u093E\u0924"
};
var ROMAN_CONSONANTS = [
  ["chh", "\u091B"],
  ["kh", "\u0916"],
  ["gh", "\u0918"],
  ["ch", "\u091A"],
  ["jh", "\u091D"],
  ["th", "\u0925"],
  ["dh", "\u0927"],
  ["ph", "\u092B"],
  ["bh", "\u092D"],
  ["sh", "\u0936"],
  ["zh", "\u091D"],
  ["k", "\u0915"],
  ["g", "\u0917"],
  ["c", "\u0915"],
  ["j", "\u091C"],
  ["t", "\u0924"],
  ["d", "\u0926"],
  ["n", "\u0928"],
  ["p", "\u092A"],
  ["f", "\u092B\u093C"],
  ["b", "\u092C"],
  ["m", "\u092E"],
  ["y", "\u092F"],
  ["r", "\u0930"],
  ["l", "\u0932"],
  ["v", "\u0935"],
  ["w", "\u0935"],
  ["s", "\u0938"],
  ["h", "\u0939"],
  ["z", "\u091C\u093C"],
  ["q", "\u0915\u093C"],
  ["x", "\u0915\u094D\u0938"]
];
var ROMAN_VOWELS = [
  ["aa", "\u0906", "\u093E"],
  ["ee", "\u0908", "\u0940"],
  ["oo", "\u090A", "\u0942"],
  ["ai", "\u0910", "\u0948"],
  ["au", "\u0914", "\u094C"],
  ["a", "\u0905", ""],
  ["i", "\u0907", "\u093F"],
  ["u", "\u0909", "\u0941"],
  ["e", "\u090F", "\u0947"],
  ["o", "\u0913", "\u094B"]
];
function romanWordToDeva(rawWord) {
  const word = rawWord.toLowerCase();
  const override = ROMAN_WORD_OVERRIDES[word];
  if (override)
    return override;
  let i = 0;
  let out = "";
  let pendingCons = null;
  const flushBare = () => {
    if (pendingCons) {
      out += pendingCons;
      pendingCons = null;
    }
  };
  while (i < word.length) {
    const rest = word.slice(i);
    if ((rest[0] === "n" || rest[0] === "m") && out.length > 0 && !pendingCons && i + 1 < word.length && !/[aeiou]/.test(word[i + 1]) && !rest.startsWith("ng")) {
      out += "\u0902";
      i += 1;
      continue;
    }
    const vowel = ROMAN_VOWELS.find(([r]) => rest.startsWith(r));
    const cons = ROMAN_CONSONANTS.find(([r]) => rest.startsWith(r));
    if (vowel && (!cons || vowel[0].length > 1 || pendingCons)) {
      if (pendingCons) {
        out += pendingCons + vowel[2];
        pendingCons = null;
      } else {
        out += vowel[1];
      }
      i += vowel[0].length;
      continue;
    }
    if (cons) {
      if (pendingCons)
        out += pendingCons + "\u094D";
      pendingCons = cons[1];
      i += cons[0].length;
      if (word[i] === "a" && word[i + 1] !== "a" && (i + 1 >= word.length || !/[aeiou]/.test(word[i + 1]))) {
        out += pendingCons;
        pendingCons = null;
        i += 1;
      }
      continue;
    }
    flushBare();
    out += rest[0];
    i += 1;
  }
  flushBare();
  return out;
}
function romanToDevanagari(text) {
  return text.replace(/[A-Za-z']+/g, (w) => romanWordToDeva(w));
}
function stripScriptLeakage(text, target) {
  if (target !== "hindi") {
    return devanagariToRoman(text).replace(/\s+/g, " ").trim();
  }
  const kept = text.split(/(\s+)/).filter((tok) => {
    if (!/[A-Za-z]/.test(tok))
      return true;
    const word = tok.replace(/[^A-Za-z]/g, "");
    if (!word)
      return true;
    if (/^[A-Z]{2,}$/.test(word))
      return true;
    if (/^[A-Z][a-z]+$/.test(word) && !ENGLISH_WORDS.has(word.toLowerCase()))
      return true;
    return false;
  });
  return kept.join("").replace(/\s+/g, " ").trim();
}
function enforceScript(text, target) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean)
    return clean;
  if (target === "hindi") {
    if (isDevaDominant(clean))
      return stripScriptLeakage(clean, "hindi");
    if (devaCount(clean) > 0) {
      const stripped = stripScriptLeakage(clean, "hindi");
      if (stripped)
        return stripped;
    }
    return romanToDevanagari(clean);
  }
  return stripScriptLeakage(clean, target);
}
var DEFAULT_AUDIO = {
  gender: "male",
  speed: 1,
  voiceVol: 100,
  bgVol: 18,
  muteOriginal: false,
  originalVol: 100,
  mute: false,
  censor: false
};
function parseAudioSettings(raw) {
  if (!raw)
    return { ...DEFAULT_AUDIO };
  try {
    const d = JSON.parse(raw);
    const num = (v, lo, hi, fallback) => typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
    return {
      gender: d.gender === "female" ? "female" : "male",
      speed: num(d.speed, 0.8, 1.2, 1),
      voiceVol: num(d.voiceVol, 0, 150, 100),
      bgVol: num(d.bgVol, 0, 100, 18),
      muteOriginal: d.muteOriginal === true,
      originalVol: num(d.originalVol, 0, 150, 100),
      mute: d.mute === true,
      censor: d.censor === true
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}
function validAudioMode(raw) {
  return raw === "hindi" || raw === "english" || raw === "original" ? raw : null;
}
function effectiveAudio(job, clip) {
  return {
    mode: validAudioMode(clip.audioMode) ?? validAudioMode(job.audioMode) ?? "original",
    settings: parseAudioSettings(clip.audioSettings ?? job.audioSettings)
  };
}
function hashText(raw) {
  let h1 = 2166136261;
  let h2 = 16777619;
  for (let i = 0;i < raw.length; i++) {
    h1 = Math.imul(h1 ^ raw.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + raw.charCodeAt(i), 31) >>> 0;
  }
  return `${h1.toString(16)}${h2.toString(16)}`;
}
var NO_SPEECH_NOTE = "No speech found in this clip \u2014 Hindi/English voice needs spoken words, so the original audio was used. Add caption lines in Fix captions and export again to dub it.";
function mergeCuesToLines(cues) {
  const clean = cues.map((c) => ({
    start: c.start,
    end: c.end,
    text: c.text.replace(/\[[^\]]*\]/g, " ").replace(/\((?:music|laughter|applause|inaudible)[^)]*\)/gi, " ").replace(/\s+/g, " ").trim()
  })).filter((c) => c.text.length > 1 && c.end > c.start);
  const lines = [];
  for (const cue of clean) {
    const prev = lines[lines.length - 1];
    const gap = prev ? cue.start - prev.end : Infinity;
    const prevDur = prev ? prev.end - prev.start : 0;
    const prevEndsSentence = prev ? /[.!?\u0964]$/.test(prev.text) : true;
    if (prev && gap < 0.9 && prevDur < 4.5 && !prevEndsSentence && prev.text.length + cue.text.length < 170) {
      prev.text = `${prev.text} ${cue.text}`;
      prev.end = cue.end;
    } else {
      lines.push({ ...cue });
    }
  }
  return lines.slice(0, 40);
}
function parseDubScript(raw) {
  if (!raw)
    return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter((c) => c && typeof c.text === "string" && c.text.trim() && c.end > c.start).map((c) => ({
      start: Math.max(0, c.start),
      end: c.end,
      text: c.text.trim().slice(0, 320)
    })).sort((a, b) => a.start - b.start).slice(0, 40) : [];
  } catch {
    return [];
  }
}
async function translateLines(ctx, lines, target, censor) {
  const joined = lines.map((l) => l.text).join(" ");
  const devanagari = (joined.match(/[\u0900-\u097F]/g) ?? []).length;
  const letters = (joined.match(/[A-Za-z\u0900-\u097F]/g) ?? []).length || 1;
  if (target === "hindi" && devanagari / letters > 0.5 && !censor)
    return lines.map((l) => ({ ...l, text: enforceScript(l.text, "hindi") }));
  if (target === "hindi" && !censor && lines.every((l) => classifyCueText(l.text) !== "english"))
    return lines.map((l) => ({ ...l, text: enforceScript(l.text, "hindi") }));
  const out = await ctx.inference.complete([
    `Translate each numbered spoken line into ${target === "hindi" ? "natural spoken Hindi written in Devanagari script" : "natural spoken English"} for a voiceover dub of a short video clip.`,
    "Rules: keep the same meaning, excitement and tone; keep names, numbers and game terms as they are; keep each line about the same length as the original so it fits the same timing; write it the way a person speaks, not textbook language.",
    censor ? "Censor swear words by replacing them with a mild word." : "Keep the original tone, including slang.",
    `Return exactly ${lines.length} lines, in the same order, one translation per input line.`,
    ...lines.map((l, i) => `${i + 1}. ${l.text}`)
  ].join(`
`), {
    schema: object({ lines: array(string2()) }),
    timeout_secs: 25
  });
  if (out.lines.length !== lines.length)
    throw new Error("The translation came back incomplete. Please try again.");
  return lines.map((l, i) => ({
    ...l,
    text: enforceScript((out.lines[i] ?? l.text).trim() || l.text, target)
  }));
}
var captionConvertCache = new Map;
async function convertCuesToLang(ctx, cues, target) {
  if (target === "auto" || cues.length === 0)
    return cues;
  cues = cues.map((c) => ({ ...c, text: c.text.replace(/\s+/g, " ").trim() })).filter((c) => c.text.length > 0);
  if (cues.length === 0)
    return cues;
  const cacheKey = `${target}|${hashText(cues.map((c) => c.text).join(`
`))}`;
  const cached = captionConvertCache.get(cacheKey);
  if (cached && cached.length === cues.length)
    return cues.map((c, i) => ({ ...c, text: cached[i] }));
  const plans = cues.map((cue) => {
    const src = classifyCueText(cue.text);
    if (target === "english") {
      if (src === "deva" || src === "hinglish")
        return { kind: "translate", to: "english", thenScript: false };
      return { kind: "keep" };
    }
    if (target === "hindi") {
      if (src === "english")
        return { kind: "translate", to: "hindi", thenScript: false };
      if (src === "neutral")
        return { kind: "keep" };
      return { kind: "script" };
    }
    if (src === "english")
      return { kind: "translate", to: "hindi", thenScript: true };
    return { kind: "script" };
  });
  const out = cues.map((cue, i) => plans[i].kind === "translate" ? "" : plans[i].kind === "keep" ? stripScriptLeakage(cue.text, target) : enforceScript(cue.text, target));
  let allTranslated = true;
  for (const to of ["english", "hindi"]) {
    const idx = plans.map((plan, i) => plan.kind === "translate" && plan.to === to ? i : -1).filter((i) => i >= 0);
    for (let start = 0;start < idx.length; start += 40) {
      const chunk = idx.slice(start, start + 40);
      try {
        const translated = await translateLines(ctx, chunk.map((i) => cues[i]), to, false);
        chunk.forEach((cueIdx, k) => {
          out[cueIdx] = enforceScript(translated[k].text, target);
        });
      } catch {
        allTranslated = false;
        for (const cueIdx of chunk)
          out[cueIdx] = enforceScript(cues[cueIdx].text, target);
      }
    }
  }
  if (allTranslated) {
    if (captionConvertCache.size > 200)
      captionConvertCache.clear();
    captionConvertCache.set(cacheKey, out);
  }
  return cues.map((c, i) => ({ ...c, text: out[i] || c.text }));
}
async function resolveRenderCues(ctx, job, clip, mode, script) {
  const lang = normalizeCaptionLang(job.captionLang);
  if (lang !== "auto") {
    const base = clipCues(clip);
    const source = base.length > 0 ? base : script;
    return convertCuesToLang(ctx, source, lang);
  }
  if (mode !== "original" && script.length > 0)
    return script.map((l) => ({ ...l, text: enforceScript(l.text, mode) }));
  return clipCues(clip);
}
function dubKeyFor(mode, settings, script, durationSec) {
  return hashText(JSON.stringify([
    mode,
    settings.gender,
    settings.speed,
    Math.round(durationSec),
    script.map((l) => [Math.round(l.start * 10), Math.round(l.end * 10), l.text])
  ]));
}
async function ensureDub(ctx, job, clip, opts) {
  if (opts.mode === "original")
    return {
      ok: false,
      noSpeech: true,
      note: "Original audio selected \u2014 no dub generated.",
      script: [],
      audioKey: null,
      audioBase64: null,
      genMs: 0,
      cached: false
    };
  const db = ctx.db();
  const duration = Math.max(1, (clip.endSec ?? (clip.startSec ?? 0) + 45) - (clip.startSec ?? 0));
  let script = opts.scriptOverride?.length ? opts.scriptOverride : parseDubScript(clip.dubScript);
  if (!opts.scriptOverride?.length && opts.sourceCues?.length)
    script = [];
  if (!opts.scriptOverride?.length && script.length > 0) {
    const joined = script.map((l) => l.text).join(" ");
    const devanagari = (joined.match(/[\u0900-\u097F]/g) ?? []).length;
    const letters = (joined.match(/[A-Za-z\u0900-\u097F]/g) ?? []).length || 1;
    const scriptIsHindi = devanagari / letters > 0.5;
    if (clip.audioMode && clip.audioMode !== opts.mode || opts.mode === "english" && scriptIsHindi || opts.mode === "hindi" && !scriptIsHindi && devanagari === 0)
      script = [];
  }
  if (script.length === 0) {
    let cues = opts.sourceCues?.length ? opts.sourceCues : clipCues(clip);
    if (cues.length === 0 && job.platform !== "upload") {
      try {
        const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
          url: job.sourceUrl,
          cacheDir: cacheDir(ctx),
          quality: "data",
          captionLang: "auto",
          captionsOn: true,
          captionsOnly: true,
          deviceId: job.deviceId ?? undefined
        });
        {
          cues = cuesForRange(info.cues, clip.startSec ?? 0, clip.endSec ?? duration);
          if (cues.length > 0 && !clip.captionCues) {
            await db.update(clips).set({
              captionCues: JSON.stringify(cues),
              captionText: cues.map((c) => c.text).join(`
`),
              updatedAt: new Date
            }).where(eq(clips.id, clip.id));
          }
        }
      } catch {}
    }
    const spoken = mergeCuesToLines(cues);
    if (spoken.length === 0) {
      await db.update(clips).set({ dubNote: NO_SPEECH_NOTE, updatedAt: new Date }).where(eq(clips.id, clip.id));
      ctx.invalidateQueries();
      return { ok: false, noSpeech: true, note: NO_SPEECH_NOTE, script: [], audioKey: null, audioBase64: null, genMs: 0, cached: false };
    }
    script = await translateLines(ctx, spoken, opts.mode === "hindi" ? "hindi" : "english", opts.settings.censor);
    await db.update(clips).set({
      dubScript: JSON.stringify(script),
      ...opts.sourceCues?.length ? {
        captionCues: JSON.stringify(opts.sourceCues),
        captionText: opts.sourceCues.map((c) => c.text).join(`
`)
      } : {},
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
    if (opts.translateOnly) {
      ctx.invalidateQueries();
      return { ok: true, noSpeech: false, note: "Script ready.", script, audioKey: null, audioBase64: null, genMs: 0, cached: false };
    }
  } else if (opts.scriptOverride?.length) {
    await db.update(clips).set({
      dubScript: JSON.stringify(script),
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
  }
  script = script.map((l) => ({
    ...l,
    text: enforceScript(l.text, opts.mode === "hindi" ? "hindi" : "english")
  }));
  const key = dubKeyFor(opts.mode, opts.settings, script, duration);
  const cacheKey = hashText(`${job.platform === "upload" ? `job${job.id}` : job.sourceUrl}|${clip.startSec ?? 0}|${clip.endSec ?? 0}|${key}`);
  if (clip.dubKey === key && clip.dubAudioKey) {
    const [row] = await db.select().from(dubCache).where(eq(dubCache.cacheKey, cacheKey));
    return { ok: true, noSpeech: false, note: "Voice ready (saved).", script, audioKey: clip.dubAudioKey, audioBase64: row?.audioBase64 ?? null, genMs: 0, cached: true };
  }
  const [cachedRow] = await db.select().from(dubCache).where(eq(dubCache.cacheKey, cacheKey));
  if (cachedRow) {
    await db.update(clips).set({
      dubScript: JSON.stringify(script),
      dubAudioKey: cachedRow.audioBlobKey,
      dubKey: key,
      dubNote: `${opts.mode === "hindi" ? "Hindi" : "English"} ${opts.settings.gender} voice mixed in${opts.settings.muteOriginal ? " (original muted)" : `, original sound at ${opts.settings.bgVol}%`}.`,
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
    ctx.invalidateQueries();
    return { ok: true, noSpeech: false, note: "Voice ready (saved).", script, audioKey: cachedRow.audioBlobKey, audioBase64: cachedRow.audioBase64, genMs: cachedRow.genMs, cached: true };
  }
  const res = await ctx.executePrivileged(clipEngine.dubVoice, {
    lines: script,
    lang: opts.mode === "hindi" ? "hi" : "en",
    gender: opts.settings.gender,
    speed: opts.settings.speed,
    durationSec: duration,
    cacheDir: cacheDir(ctx),
    deviceId: job.deviceId ?? undefined
  });
  if (!res.ok || !res.base64) {
    throw new Error(res.error ?? "Voice generation failed. Tap Retry.");
  }
  const bytes = decodeBase64(res.base64);
  if (!bytes || bytes.length < 1024)
    throw new Error("The generated voice was empty. Tap Retry.");
  const audioKey = `dub/${clip.id}-${key}.mp3`;
  await Promise.all([
    ctx.blobs.put(audioKey, bytes, { contentType: "audio/mpeg", public: true }),
    db.insert(dubCache).values({
      cacheKey,
      script: JSON.stringify(script),
      audioBlobKey: audioKey,
      audioBase64: bytes.length <= 1200000 ? res.base64 : null,
      genMs: res.genMs
    }).catch(() => {
      return;
    })
  ]);
  await db.update(clips).set({
    dubScript: JSON.stringify(script),
    dubAudioKey: audioKey,
    dubKey: key,
    dubNote: `${opts.mode === "hindi" ? "Hindi" : "English"} ${opts.settings.gender} voice mixed in${opts.settings.muteOriginal ? " (original muted)" : `, original sound at ${opts.settings.bgVol}%`}. Voice generated in ${Math.max(1, Math.round(res.genMs / 1000))}s.`,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  ctx.invalidateQueries();
  return {
    ok: true,
    noSpeech: false,
    note: `${opts.mode === "hindi" ? "Hindi" : "English"} voice ready in ${Math.max(1, Math.round(res.genMs / 1000))}s.`,
    script,
    audioKey,
    audioBase64: bytes.length <= 1200000 ? res.base64 : null,
    genMs: res.genMs,
    cached: false
  };
}
function step(partial) {
  return {
    partBase64: null,
    partIndex: -1,
    clipId: 0,
    needsJoin: false,
    ...partial
  };
}
function friendlyError(raw) {
  const msg = (raw ?? "").trim();
  if (!msg)
    return "Something went wrong while making this clip.";
  if (/wall-clock|timed? ?out|timeout/i.test(msg))
    return "The stream took too long to answer (it may be throttling).";
  if (/403|forbidden/i.test(msg))
    return "The platform refused the download just now (403).";
  if (/privileged|executor/i.test(msg))
    return "The clip engine was busy and could not finish in time.";
  return msg.length > 220 ? `${msg.slice(0, 220)}...` : msg;
}
async function failClip(ctx, clipId, note) {
  const db = ctx.db();
  await db.update(clips).set({
    status: "needs_attention",
    stage: "Needs attention",
    statusNote: note,
    updatedAt: new Date
  }).where(eq(clips.id, clipId));
  ctx.invalidateQueries();
}
async function spawnAgentRenderInternal(ctx, clipId) {
  const db = ctx.db();
  const [clip] = await db.select().from(clips).where(eq(clips.id, clipId));
  if (!clip)
    return { ok: false, note: "Clip not found." };
  if (clip.status === "ready" && clip.videoBlobKey)
    return { ok: true, note: "Clip already ready." };
  const [job] = await db.select().from(jobs).where(eq(jobs.id, clip.jobId));
  if (!job)
    return { ok: false, note: "Job not found." };
  const dims = job.quality === "hd" ? "1080x1920" : "720x1280";
  const hasRange = clip.startSec !== null && clip.endSec !== null && clip.endSec > clip.startSec;
  const start = clip.startSec ?? 0;
  const end = clip.endSec ?? start + job.clipLengthSec;
  const message = [
    `Render ONE vertical clip for the clipkaro app and save it through the saveClipResult action. Work fast and finish with exactly one saveClipResult call.`,
    `Source: ${job.sourceUrl} (${job.platform}${job.isLive ? ", was live" : ""})`,
    job.isLive ? `This was a live stream. If it is still live, capture the latest ${end - start}s ending ~20s behind the live edge (YouTube live HLS segments are addressable by /sq/<n>/ in the manifest URL from yt-dlp -g; fetch the segment range, concat, mux). If it has ended, clip ${start}s-${end}s from the VOD (post-live DASH fragments are fetchable by appending &sq=<n>, 2s each). Never wait for a replay.` : hasRange ? `Clip range: ${start}s to ${end}s of the source. Download only that segment (yt-dlp stream URLs + ffmpeg input seeking; H.264 formats only).` : `Pick the single most engaging ${job.clipLengthSec}s moment yourself (most-replayed heatmap, chapters, or speech energy) and clip that range. Download only that segment (yt-dlp stream URLs + ffmpeg input seeking; H.264 formats only).`,
    `Output: MP4 ${dims} (9:16), 30fps, H.264 + AAC, faststart. Layout "${clip.layout ?? job.layout}" with settings ${clip.layoutSettings ?? job.layoutSettings ?? "{}"}: gameBox/camBox are fractions of the source frame; crop those boxes and stack game on top, cam below by the split fraction (swap flips order). For other layouts use a sensible center crop / blur background.`,
    job.hookTitle ? `Burn hook title at top: "${job.hookTitle}"` : `No hook title.`,
    job.captions ? `Captions: use platform subtitles/auto-captions for the range if available (word-by-word, bold white with blue highlight, bottom); if none, no captions. Caption template: ${clip.captionTemplate ?? job.captionTemplate}. Caption language is EXACTLY "${normalizeCaptionLang(job.captionLang)}": english = pure English, hindi = Hindi in Devanagari only, hinglish = Hindi words in Roman/Latin script only (transliterate Devanagari, never burn Devanagari for hinglish), auto = source language. Convert the caption text to that language/script before burning.` : `No captions.`,
    (() => {
      const audio = effectiveAudio(job, clip);
      if (audio.mode === "original")
        return audio.settings.mute ? `Audio: MUTE the original sound completely (silent audio track).` : `Audio: original source sound at ${audio.settings.originalVol}% volume${job.normalizeAudio ? ", loudness-normalized" : ""}.`;
      const script = parseDubScript(clip.dubScript);
      const lang = audio.mode === "hindi" ? "Hindi" : "English";
      return [
        `Audio: AI ${lang} voiceover dub is REQUIRED \u2014 never ship original audio labelled as dubbed.`,
        script.length ? `Dub script (clip-relative seconds): ${JSON.stringify(script)}` : `First transcribe the spoken lines with timings from the platform caption track, translate them into natural spoken ${lang}${audio.mode === "hindi" ? " in Devanagari" : ""}, keeping names/numbers and similar line lengths. If there is no speech, keep original audio and say so in the seoCaption title field note.`,
        `Speak each line with: /opt/hatch/bin/tts speak --voice ${audio.mode === "hindi" ? audio.settings.gender === "female" ? "avocado_v2:MAI_01_hi_in_1021f742" : "avocado_v2:MAI_03_hi_in_c8f8aaaf" : audio.settings.gender === "female" ? "avocado_v2:MAI_01" : "avocado_v2:MAI_03"} --language ${audio.mode === "hindi" ? "hi" : "en"} --speed ${Math.round(audio.settings.speed * 100)} --output line.mp3 --text "<line>" (${audio.settings.gender} voice). Fit each line to its timing window with ffmpeg atempo (0.85-1.7), delay to its start, mix lines into one voice track, then mix over the original ${audio.settings.muteOriginal ? "MUTED completely" : `ducked to ${audio.settings.bgVol}%`} with voice at ${audio.settings.voiceVol}%. Burned captions should be the ${lang} dub lines.`
      ].join(" ");
    })(),
    `Tools: ffmpeg/ffprobe are installed; yt-dlp via PYTHONPATH="$HOME/.local/lib/python3.12/site-packages" python3 -m yt_dlp (pip install --user yt-dlp if missing).`,
    `Save with saveClipResult {jobId: ${job.id}, accessToken: "${job.accessToken ?? ""}", slotIndex: ${clip.slotIndex}, startSec: <actual start>, endSec: <actual end>, title: "<short catchy clip title>", seoCaption: "<copy-ready caption with hashtags>", videoBase64: {"$file": "<path to rendered mp4>"}}. If rendering truly fails after real retries, call saveClipResult {jobId: ${job.id}, accessToken: "${job.accessToken ?? ""}", slotIndex: ${clip.slotIndex}, error: "<real reason in English>"}. This final saveClipResult call is required.`
  ].join(`
`);
  try {
    await ctx.agent.spawnTask(message, {
      expectsAction: "saveClipResult",
      dedupeKey: `render-clip-${clip.id}-${Date.now()}`
    });
  } catch {
    return { ok: false, note: "Background render could not start." };
  }
  await db.update(clips).set({
    status: "processing",
    stage: "Finishing in background",
    statusNote: "This clip is being finished in the background. It will appear here when ready \u2014 you can close the app.",
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  await db.update(jobs).set({ status: "processing", analyzed: true, updatedAt: new Date }).where(eq(jobs.id, job.id));
  ctx.invalidateQueries();
  return { ok: true, note: "Background render started." };
}
function sourceCacheKey(url, captionLang) {
  return `${url}|${captionLang}`;
}
async function saveSourceCache(ctx, url, captionLang, data) {
  const db = ctx.db();
  const key = sourceCacheKey(url, captionLang);
  const [existing] = await db.select().from(sourceCache).where(eq(sourceCache.cacheKey, key));
  if (existing) {
    if (data.cues.length === 0) {
      try {
        const prior = JSON.parse(existing.data);
        if (prior.cues?.length > 0)
          data = { ...data, cues: prior.cues };
      } catch {}
    }
    await db.update(sourceCache).set({ data: JSON.stringify(data), createdAt: new Date }).where(eq(sourceCache.id, existing.id));
  } else {
    await db.insert(sourceCache).values({ cacheKey: key, data: JSON.stringify(data) });
  }
}
async function loadSourceCache(ctx, job) {
  if (job.platform === "upload")
    return null;
  const db = ctx.db();
  const langs = job.captionLang === "auto" ? ["auto"] : [job.captionLang, "auto"];
  for (const lang of langs) {
    const [row] = await db.select().from(sourceCache).where(eq(sourceCache.cacheKey, sourceCacheKey(job.sourceUrl, lang)));
    if (!row)
      continue;
    const ageMs = Date.now() - row.createdAt.getTime();
    try {
      const data = JSON.parse(row.data);
      if (data.streamUrls.length === 0)
        continue;
      const phoneOnly = data.streamUrls.every((u) => u.startsWith("phone://"));
      if (job.quality === "hd" && !phoneOnly)
        continue;
      if (data.isLive && ageMs > 90 * 1000)
        continue;
      if (!data.isLive && ageMs > (phoneOnly ? 6 * 60 : 30) * 60 * 1000)
        continue;
      return data;
    } catch {
      continue;
    }
  }
  return null;
}
async function loadSourceCacheByUrl(ctx, url) {
  const db = ctx.db();
  const [row] = await db.select().from(sourceCache).where(eq(sourceCache.cacheKey, sourceCacheKey(url, "auto")));
  if (!row)
    return null;
  if (Date.now() - row.createdAt.getTime() > 30 * 60 * 1000)
    return null;
  try {
    const data = JSON.parse(row.data);
    return data.streamUrls.length > 0 && !data.isLive ? data : null;
  } catch {
    return null;
  }
}
function previewBlobKey(url, startSec, endSec) {
  const raw = `v3|${url}|${Math.round(startSec)}|${Math.round(endSec)}`;
  let h1 = 2166136261;
  let h2 = 16777619;
  for (let i = 0;i < raw.length; i++) {
    h1 = Math.imul(h1 ^ raw.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + raw.charCodeAt(i), 31) >>> 0;
  }
  return `previews/${h1.toString(16)}${h2.toString(16)}-${Math.round(startSec)}-${Math.round(endSec)}.mp4`;
}
async function analyzeStep(ctx, job, sourceBase64 = null) {
  const db = ctx.db();
  await setJobProgress(ctx, job.id, "Checking link", 6, "Checking the link and reading the video details...");
  let durationSec = job.sourceDurationSec;
  let heatmap = [];
  let chapters = [];
  let allCues = [];
  let analyzeError = null;
  let streamUrls = parseStringArray(job.sourceUrls);
  let previewUrls = [];
  if (job.platform !== "upload") {
    const cached = await loadSourceCache(ctx, job).catch(() => null);
    if (cached) {
      durationSec = cached.durationSec ?? durationSec;
      heatmap = cached.heatmap;
      chapters = cached.chapters;
      allCues = cached.cues;
      streamUrls = cached.streamUrls;
      previewUrls = cached.previewUrls ?? [];
      if (allCues.length === 0 && (job.captions || job.audioMode !== "original") && job.platform === "youtube" && !cached.isLive && streamUrls.length > 0 && streamUrls.every((u) => u.startsWith("phone://"))) {
        try {
          const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
            url: job.sourceUrl,
            cacheDir: cacheDir(ctx),
            quality: "data",
            captionLang: "auto",
            captionsOn: true,
            captionsOnly: true,
            deviceId: job.deviceId ?? undefined
          });
          if (info.cues.length > 0)
            allCues = info.cues;
        } catch {}
      }
      if (!job.thumbnailBlobKey && cached.thumbnailUrl)
        fetchThumbnail(ctx, cached.thumbnailUrl).then((key) => key ? db.update(jobs).set({ thumbnailBlobKey: key, updatedAt: new Date }).where(eq(jobs.id, job.id)) : undefined);
      const thumbnailBlobKey = job.thumbnailBlobKey;
      await db.update(jobs).set({
        sourceTitle: cached.title ?? job.sourceTitle,
        sourceAuthor: cached.uploader ?? job.sourceAuthor,
        sourceDurationSec: durationSec,
        thumbnailBlobKey,
        sourceUrls: JSON.stringify(streamUrls),
        isLive: cached.isLive,
        liveEdgeSq: job.liveEdgeSq ?? cached.liveEdgeSq,
        liveSegDur: job.liveSegDur ?? cached.liveSegDur,
        updatedAt: new Date
      }).where(eq(jobs.id, job.id));
      job = {
        ...job,
        isLive: cached.isLive,
        liveEdgeSq: job.liveEdgeSq ?? cached.liveEdgeSq,
        liveSegDur: job.liveSegDur ?? cached.liveSegDur,
        sourceUrls: JSON.stringify(streamUrls),
        sourceDurationSec: durationSec
      };
    }
    let skipAnalyze = false;
    if (!cached && job.platform === "youtube" && !job.isLive && durationSec && streamUrls.length > 0 && streamUrls.every((u) => u.startsWith("phone://"))) {
      if (job.mode === "manual")
        skipAnalyze = true;
      else {
        const pendingClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
        skipAnalyze = pendingClips.length > 0 && pendingClips.every((c) => c.status === "ready" || c.startSec !== null && c.endSec !== null && c.endSec > c.startSec);
      }
    }
    try {
      if (cached || skipAnalyze)
        throw new Error("__cached__");
      const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
        url: job.sourceUrl,
        cacheDir: cacheDir(ctx),
        quality: job.quality,
        captionLang: job.captionLang,
        captionsOn: job.captions || job.audioMode !== "original",
        deviceId: job.deviceId ?? undefined
      });
      if (info.previewUrls.length > 0)
        previewUrls = info.previewUrls;
      if (info.ok) {
        if (info.isLive && info.streamUrls.length === 0) {
          analyzeError = "This stream is live but its live feed could not be read just now. Retrying automatically...";
        }
        durationSec = info.durationSec ?? durationSec;
        heatmap = info.heatmap;
        chapters = info.chapters;
        allCues = info.cues;
        if (info.streamUrls.length > 0)
          streamUrls = info.streamUrls;
        if (!info.isLive && info.streamUrls.length > 0) {
          const prior = await loadSourceCacheByUrl(ctx, job.sourceUrl).catch(() => null);
          await saveSourceCache(ctx, job.sourceUrl, job.captionLang, {
            title: info.title,
            uploader: info.uploader,
            durationSec: info.durationSec,
            isLive: info.isLive,
            thumbnailUrl: info.thumbnailUrl,
            streamUrls: info.streamUrls,
            previewUrls: info.previewUrls.length ? info.previewUrls : prior?.previewUrls,
            dataUrls: info.dataUrls,
            heatmap: info.heatmap,
            chapters: info.chapters,
            cues: info.cues,
            liveEdgeSq: info.liveEdgeSq,
            liveSegDur: info.liveSegDur
          }).catch(() => {
            return;
          });
        }
        if (!job.thumbnailBlobKey && info.thumbnailUrl)
          fetchThumbnail(ctx, info.thumbnailUrl).then((key) => key ? db.update(jobs).set({ thumbnailBlobKey: key, updatedAt: new Date }).where(eq(jobs.id, job.id)) : undefined);
        const thumbnailBlobKey = job.thumbnailBlobKey;
        await db.update(jobs).set({
          sourceTitle: info.title ?? job.sourceTitle,
          sourceAuthor: info.uploader ?? job.sourceAuthor,
          sourceDurationSec: durationSec,
          thumbnailBlobKey,
          sourceUrls: JSON.stringify(streamUrls),
          isLive: info.isLive,
          liveEdgeSq: job.liveEdgeSq ?? info.liveEdgeSq,
          liveSegDur: job.liveSegDur ?? info.liveSegDur,
          updatedAt: new Date
        }).where(eq(jobs.id, job.id));
        job = {
          ...job,
          isLive: info.isLive,
          liveEdgeSq: job.liveEdgeSq ?? info.liveEdgeSq,
          liveSegDur: job.liveSegDur ?? info.liveSegDur,
          sourceUrls: JSON.stringify(streamUrls),
          sourceDurationSec: durationSec
        };
      } else {
        analyzeError = info.error;
        durationSec = info.durationSec ?? durationSec;
        heatmap = info.heatmap;
        allCues = info.cues;
        const vidForCache = job.platform === "youtube" && !info.isLive ? job.sourceUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1] : undefined;
        if (vidForCache && (durationSec || heatmap.length || allCues.length))
          await saveSourceCache(ctx, job.sourceUrl, job.captionLang, {
            title: info.title,
            uploader: info.uploader,
            durationSec: info.durationSec,
            isLive: info.isLive,
            thumbnailUrl: info.thumbnailUrl,
            streamUrls: [`phone://${vidForCache}`],
            heatmap: info.heatmap,
            chapters: info.chapters,
            cues: info.cues,
            liveEdgeSq: info.liveEdgeSq,
            liveSegDur: info.liveSegDur
          }).catch(() => {
            return;
          });
        if (!job.thumbnailBlobKey && info.thumbnailUrl)
          fetchThumbnail(ctx, info.thumbnailUrl).then((key) => key ? db.update(jobs).set({ thumbnailBlobKey: key, updatedAt: new Date }).where(eq(jobs.id, job.id)) : undefined);
        const thumbnailBlobKey = job.thumbnailBlobKey;
        await db.update(jobs).set({
          sourceTitle: info.title ?? job.sourceTitle,
          sourceAuthor: info.uploader ?? job.sourceAuthor,
          sourceDurationSec: durationSec,
          thumbnailBlobKey,
          isLive: info.isLive,
          updatedAt: new Date
        }).where(eq(jobs.id, job.id));
        job = { ...job, isLive: info.isLive };
      }
    } catch (e) {
      if (!(e instanceof Error && e.message === "__cached__"))
        analyzeError = friendlyError(e instanceof Error ? e.message : "Could not read this link.");
    }
  }
  if (analyzeError && streamUrls.length === 0 && job.platform === "youtube" && !job.isLive) {
    const vid = job.sourceUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1];
    if (vid) {
      streamUrls = [`phone://${vid}`];
      analyzeError = null;
      await db.update(jobs).set({ sourceUrls: JSON.stringify(streamUrls), updatedAt: new Date }).where(eq(jobs.id, job.id));
      job = { ...job, sourceUrls: JSON.stringify(streamUrls) };
    }
  }
  if (analyzeError && streamUrls.length === 0 && job.platform !== "upload") {
    const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
    const attempts = Math.max(0, ...jobClips.map((c) => c.attempts));
    const hardBlocked = /blocking|blocked|private|sign-in|unavailable/i.test(analyzeError);
    if (attempts < 1) {
      for (const clip of jobClips) {
        if (clip.status === "ready")
          continue;
        await db.update(clips).set({
          status: "processing",
          stage: "Checking link",
          statusNote: `Attempt ${attempts + 2} of 2: ${analyzeError} Trying again...`,
          attempts: attempts + 1,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
      }
      await db.update(jobs).set({ analyzed: false, status: "processing", updatedAt: new Date }).where(eq(jobs.id, job.id));
      ctx.invalidateQueries();
      return step({ ok: true, done: false, note: "Retrying link check." });
    }
    let spawned = 0;
    for (const clip of jobClips) {
      if (clip.status === "ready")
        continue;
      if (hardBlocked && job.platform === "youtube" && !job.isLive) {
        await db.update(clips).set({ status: "processing", stage: "Getting video from your phone", statusNote: "YouTube blocks this server, so your phone is sending this part. Keep the app open...", updatedAt: new Date }).where(eq(clips.id, clip.id));
        spawned += 1;
        continue;
      }
      if (hardBlocked) {
        await failClip(ctx, clip.id, analyzeError);
        continue;
      }
      const bg = await spawnAgentRenderInternal(ctx, clip.id);
      if (bg.ok)
        spawned += 1;
      else
        await failClip(ctx, clip.id, `${analyzeError} Tap Retry to try again.`);
    }
    await db.update(jobs).set({
      analyzed: true,
      status: spawned > 0 ? "processing" : "needs_attention",
      stage: spawned > 0 ? "Finishing in background" : "Needs attention",
      statusNote: spawned > 0 ? "The fast engine could not read this link, so your clips are being finished in the background. They will appear in My clips when ready." : analyzeError,
      updatedAt: new Date
    }).where(eq(jobs.id, job.id));
    ctx.invalidateQueries();
    return step({
      ok: spawned > 0,
      done: true,
      note: spawned > 0 ? "Finishing in background." : analyzeError
    });
  }
  if (job.isLive) {
    if (streamUrls.length === 0) {
      const note = analyzeError ?? "This stream is live but its live feed could not be read just now. Tap Retry and it will capture the latest moment.";
      await db.update(jobs).set({ status: "needs_attention", stage: "Needs attention", statusNote: note, analyzed: true, updatedAt: new Date }).where(eq(jobs.id, job.id));
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      for (const clip of jobClips) {
        if (clip.status !== "ready")
          await failClip(ctx, clip.id, note);
      }
      ctx.invalidateQueries();
      return step({ ok: false, done: true, note });
    }
    const liveClips = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
    let livePicks = [];
    let liveCapturePath = null;
    if (job.mode === "auto" && liveClips.some((c) => c.status !== "ready")) {
      await setJobProgress(ctx, job.id, "Capturing live moment", 10, "Recording the live stream for a bit to find the loudest, highest-energy moment...");
      try {
        const energy = await ctx.executePrivileged(clipEngine.energyMoments, {
          urls: streamUrls,
          isLive: true,
          liveEdgeSq: job.liveEdgeSq,
          liveSegDur: job.liveSegDur,
          durationSec: durationSec ?? 0,
          clipLengthSec: job.clipLengthSec,
          count: job.clipCount,
          cacheDir: cacheDir(ctx)
        });
        if (energy.ok && energy.capturePath && energy.picks.length > 0) {
          livePicks = energy.picks;
          liveCapturePath = energy.capturePath;
        }
      } catch {}
    }
    for (const clip of liveClips) {
      const pick = livePicks[clip.slotIndex] ?? livePicks[livePicks.length - 1];
      if (pick && liveCapturePath && clip.status !== "ready") {
        await db.update(clips).set({
          startSec: pick.startSec,
          endSec: pick.endSec,
          segmentCachePath: liveCapturePath,
          title: clip.title ?? `High-energy live moment ${clip.slotIndex + 1}`,
          status: "processing",
          stage: "Capturing live moment",
          statusNote: "Picked the loudest moment from the live capture. Rendering it now...",
          partsDone: 0,
          partPaths: null,
          chunkPaths: null,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        continue;
      }
      if (clip.status === "ready")
        continue;
      const len = clip.startSec !== null && clip.endSec !== null && clip.endSec > clip.startSec ? clip.endSec - clip.startSec : job.clipLengthSec;
      const elapsed = durationSec ?? 0;
      const back = job.liveBackSec + clip.slotIndex * (len + 10) + 20;
      const absEnd = Math.max(len, elapsed - back);
      const rangeCues = cuesForRange(allCues, absEnd - len, absEnd);
      await db.update(clips).set({
        startSec: 0,
        endSec: len,
        title: clip.title ?? `Live moment ${clip.slotIndex + 1}`,
        captionCues: clip.captionCues ?? (rangeCues.length ? JSON.stringify(rangeCues) : null),
        captionText: clip.captionText ?? (rangeCues.length ? rangeCues.map((c) => c.text).join(`
`) : null),
        status: "processing",
        stage: "Capturing live moment",
        statusNote: null,
        partsDone: clip.partsDone,
        updatedAt: new Date
      }).where(eq(clips.id, clip.id));
    }
    await db.update(jobs).set({ analyzed: true, updatedAt: new Date }).where(eq(jobs.id, job.id));
    await setJobProgress(ctx, job.id, "Capturing live moment", 14, "This stream is live, so the latest moment is being captured directly from the live feed. No need to wait for the replay.");
    return step({ ok: true, done: false, note: "Live capture started." });
  }
  let moments = [];
  if (job.mode === "manual") {
    moments = [
      {
        start: job.manualStartSec ?? 0,
        end: job.manualEndSec ?? job.clipLengthSec,
        title: null
      }
    ];
  } else {
    if (!durationSec && job.platform === "youtube" && !job.isLive) {
      durationSec = Math.max(600, job.clipLengthSec * job.clipCount * 4);
    }
    if (!durationSec) {
      const note = analyzeError ?? "The video length could not be read, so auto moments cannot be picked. Try manual mode with a start and end time, or tap Retry.";
      await db.update(jobs).set({
        status: "needs_attention",
        stage: "Needs attention",
        statusNote: note,
        analyzed: true,
        updatedAt: new Date
      }).where(eq(jobs.id, job.id));
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      for (const clip of jobClips) {
        if (clip.status !== "ready")
          await failClip(ctx, clip.id, note);
      }
      ctx.invalidateQueries();
      return step({ ok: false, done: true, note });
    }
    moments = pickMoments({
      durationSec,
      clipLengthSec: job.clipLengthSec,
      count: job.clipCount,
      heatmap,
      chapters,
      cues: allCues
    });
    const canEnergyScan = job.platform === "upload" || previewUrls.some((u) => u.startsWith("http")) || streamUrls.some((u) => u.startsWith("http"));
    if (heatmap.length === 0 && durationSec >= 30 && canEnergyScan && allCues.length < 30) {
      try {
        await setJobProgress(ctx, job.id, "Finding best moments", 12, "Scanning for the loudest, highest-energy moments...");
        const energy = await ctx.executePrivileged(clipEngine.energyMoments, {
          urls: job.platform === "upload" ? [] : previewUrls.length > 0 ? previewUrls : streamUrls,
          segmentPath: job.platform === "upload" ? job.sourceCachePath : null,
          segmentBase64: job.platform === "upload" ? sourceBase64 : null,
          isLive: false,
          durationSec,
          clipLengthSec: job.clipLengthSec,
          count: job.clipCount,
          cacheDir: cacheDir(ctx)
        });
        if (energy.ok && energy.picks.length > 0) {
          moments = energy.picks.map((pick) => ({
            start: pick.startSec,
            end: pick.endSec,
            title: "High-energy moment"
          }));
        }
      } catch {}
    }
  }
  const clips2 = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
  let momentIdx = 0;
  for (const clip of clips2) {
    if (clip.status === "ready")
      continue;
    if (clip.startSec !== null && clip.endSec !== null) {
      momentIdx += 1;
      const rangeCues = cuesForRange(allCues, clip.startSec, clip.endSec);
      await db.update(clips).set({
        captionCues: clip.captionCues ?? (rangeCues.length ? JSON.stringify(rangeCues) : null),
        captionText: clip.captionText ?? (rangeCues.length ? rangeCues.map((c) => c.text).join(`
`) : null),
        status: "processing",
        stage: "Downloading segment",
        statusNote: null,
        updatedAt: new Date
      }).where(eq(clips.id, clip.id));
      continue;
    }
    const moment = moments[momentIdx] ?? moments[moments.length - 1];
    momentIdx += 1;
    if (!moment)
      continue;
    const start = Math.round(moment.start);
    const end = Math.round(moment.end);
    const rangeCues = cuesForRange(allCues, start, end);
    await db.update(clips).set({
      startSec: start,
      endSec: end,
      title: clip.title ?? moment.title,
      captionCues: clip.captionCues ?? (rangeCues.length ? JSON.stringify(rangeCues) : null),
      captionText: clip.captionText ?? (rangeCues.length ? rangeCues.map((c) => c.text).join(`
`) : null),
      status: "processing",
      stage: "Downloading segment",
      statusNote: null,
      partsDone: 0,
      partPaths: null,
      chunkPaths: null,
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
  }
  await db.update(jobs).set({ analyzed: true, updatedAt: new Date }).where(eq(jobs.id, job.id));
  await setJobProgress(ctx, job.id, "Finding best moments", 14, moments.length > 0 ? `Best moments picked. Downloading only the needed segments...` : "Downloading only the needed segments...");
  return step({ ok: true, done: false, note: "Analyzed." });
}
var CAPTION_WAIT_MS = 25000;
var captionWaitStartedAt = new Map;
async function clipStep(ctx, job, clip, clipIndex, totalClips, heldParts, sourceBase64) {
  const db = ctx.db();
  const start = clip.startSec ?? 0;
  const end = clip.endSec ?? start + job.clipLengthSec;
  const duration = Math.max(1, end - start);
  const partSec = PART_SEC[job.quality];
  const partCount = Math.max(1, Math.ceil(duration / partSec));
  const pct = (phase) => 14 + (clipIndex + phase) / Math.max(1, totalClips) * 84;
  let partsDone = Math.min(clip.partsDone, partCount);
  let storedCount = 0;
  try {
    storedCount = JSON.parse(clip.partPaths ?? "[]").filter(Boolean).length;
  } catch {
    storedCount = 0;
  }
  if (storedCount < partsDone && heldParts < partsDone)
    partsDone = Math.max(storedCount, heldParts);
  if (partsDone >= partCount) {
    await setJobProgress(ctx, job.id, `Finishing clip ${clipIndex + 1} of ${totalClips}`, pct(0.95));
    return step({
      ok: true,
      done: false,
      note: "Joining parts.",
      clipId: clip.id,
      needsJoin: true
    });
  }
  const partIndex = partsDone;
  let urls = job.platform === "upload" ? [] : parseStringArray(job.sourceUrls);
  const liveCapturePath = job.isLive && clip.segmentCachePath ? clip.segmentCachePath : null;
  if (job.platform === "youtube" && !job.isLive) {
    const vid = job.sourceUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1];
    if (vid && !urls.some((u) => u.startsWith("phone://")))
      urls = [`phone://${vid}`, ...urls];
  }
  const hasPhoneMarker = urls.some((u) => u.startsWith("phone://"));
  const captionsCleared = clip.captionCues === "[]";
  let effectiveQuality = job.quality;
  if (job.quality === "fast" && clip.attempts >= 1 && !job.isLive && job.platform !== "upload") {
    const cached = await loadSourceCacheByUrl(ctx, job.sourceUrl).catch(() => null);
    if (cached?.dataUrls?.length) {
      const previewAudio = cached.previewUrls?.[1];
      const phoneMarker = urls.filter((u) => u.startsWith("phone://"));
      urls = [
        ...phoneMarker,
        ...previewAudio && cached.dataUrls[0] ? [cached.dataUrls[0], previewAudio] : cached.dataUrls
      ];
      effectiveQuality = "data";
    }
  }
  if (job.platform !== "upload" && urls.length === 0) {
    await db.update(jobs).set({ analyzed: false, updatedAt: new Date }).where(eq(jobs.id, job.id));
    return step({ ok: true, done: false, note: "Refreshing stream link." });
  }
  if (job.platform === "upload" && !sourceBase64) {
    await failClip(ctx, clip.id, "Uploaded videos render while the app stays open. Upload the video again to make this clip.");
    return step({ ok: false, done: false, note: "Upload source unavailable." });
  }
  const audio = effectiveAudio(job, clip);
  const captionLang = normalizeCaptionLang(job.captionLang);
  let clipForCues = clip;
  let captionFetchTried = false;
  if ((job.captions || audio.mode !== "original") && !captionsCleared && clipCues(clip).length === 0 && parseDubScript(clip.dubScript).length === 0 && job.platform === "youtube" && !job.isLive) {
    captionFetchTried = true;
    let trackSeen = false;
    let phoneInPlay = false;
    try {
      const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
        url: job.sourceUrl,
        cacheDir: cacheDir(ctx),
        quality: "data",
        captionLang: "auto",
        captionsOn: true,
        captionsOnly: true,
        deviceId: job.deviceId ?? undefined
      });
      trackSeen = info.cues.length > 0;
      phoneInPlay = info.phoneSegment === true;
      const fetched = cuesForRange(info.cues, start, end);
      if (fetched.length > 0) {
        clipForCues = {
          ...clipForCues,
          captionCues: JSON.stringify(fetched),
          captionText: fetched.map((c) => c.text).join(`
`)
        };
        await db.update(clips).set({
          captionCues: clipForCues.captionCues,
          captionText: clipForCues.captionText,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id)).catch(() => {
          return;
        });
      }
    } catch {}
    if (!trackSeen && phoneInPlay && clipCues(clipForCues).length === 0) {
      const now = Date.now();
      const startedAt = captionWaitStartedAt.get(job.id) ?? now;
      captionWaitStartedAt.set(job.id, startedAt);
      if (captionWaitStartedAt.size > 500) {
        for (const [k, v] of captionWaitStartedAt)
          if (now - v > 10 * 60 * 1000)
            captionWaitStartedAt.delete(k);
      }
      if (now - startedAt < CAPTION_WAIT_MS) {
        if (clip.stage !== "Getting captions from your phone")
          await db.update(clips).set({
            status: "processing",
            stage: "Getting captions from your phone",
            statusNote: "Your phone sent the video; waiting a few seconds for its caption track so the words burn into the clip. Keep the app open...",
            updatedAt: new Date
          }).where(eq(clips.id, clip.id)).catch(() => {
            return;
          });
        ctx.invalidateQueries();
        return step({
          ok: true,
          done: false,
          note: "busy: waiting for captions from your phone",
          clipId: clip.id
        });
      }
      console.log(`[captions] job ${job.id} clip ${clip.id}: no phone caption track after ${CAPTION_WAIT_MS}ms grace, rendering without burned captions`);
    }
  }
  let dubScript = [];
  let dubUrl = null;
  let dubBase64 = null;
  let origGain = audio.settings.mute ? 0 : audio.settings.originalVol / 100;
  let voiceGain = audio.mode === "original" ? 0 : audio.settings.voiceVol / 100;
  if (audio.mode === "hindi" || audio.mode === "english") {
    origGain = audio.settings.muteOriginal ? 0 : audio.settings.bgVol / 100;
    const hasScript = parseDubScript(clip.dubScript).length > 0;
    try {
      const dub = await ensureDub(ctx, job, clipForCues, {
        mode: audio.mode,
        settings: audio.settings,
        translateOnly: !hasScript
      });
      if (dub.noSpeech) {
        origGain = audio.settings.mute ? 0 : audio.settings.originalVol / 100;
        dubScript = [];
      } else if (!hasScript) {
        await db.update(clips).set({
          status: "processing",
          stage: `Making ${audio.mode === "hindi" ? "Hindi" : "English"} voice`,
          statusNote: `${audio.mode === "hindi" ? "Hindi" : "English"} script ready (${dub.script.length} lines). Generating the voice now...`,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        ctx.invalidateQueries();
        return step({
          ok: true,
          done: false,
          note: `${audio.mode === "hindi" ? "Hindi" : "English"} script ready. Generating voice.`,
          clipId: clip.id
        });
      } else {
        dubScript = dub.script;
        dubBase64 = dub.audioBase64;
        dubUrl = dub.audioKey ? await ctx.blobs.getUrl(dub.audioKey, { public: true }).catch(() => null) : null;
        if (!dubUrl && !dubBase64)
          throw new Error("The generated voice track could not be loaded. Tap Retry.");
      }
    } catch (e) {
      const langLabel = audio.mode === "hindi" ? "Hindi" : "English";
      const MAX_DUB_ATTEMPTS = 3;
      const prevAttempt = Number(/retrying \(attempt (\d+) of \d+\)/.exec(clip.dubNote ?? "")?.[1] ?? 0);
      const attempt = (Number.isFinite(prevAttempt) ? prevAttempt : 0) + 1;
      console.error(`[dub] clip ${clip.id} ${langLabel} voice attempt ${attempt}/${MAX_DUB_ATTEMPTS} failed:`, e instanceof Error ? e.message : e);
      if (attempt < MAX_DUB_ATTEMPTS) {
        const note = `Making ${langLabel} voice \xB7 retrying (attempt ${attempt} of ${MAX_DUB_ATTEMPTS}). The voice service hiccuped \u2014 trying again automatically. Keep the app open.`;
        await db.update(clips).set({
          status: "processing",
          stage: `Making ${langLabel} voice`,
          statusNote: note,
          dubNote: note,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        ctx.invalidateQueries();
        return step({ ok: true, done: false, note, clipId: clip.id });
      }
      const note = `The clip was not rendered with the wrong audio. Tap Retry to generate the ${langLabel} voice again, or switch Audio to Original in the clip editor.`;
      await db.update(clips).set({ dubNote: note, updatedAt: new Date }).where(eq(clips.id, clip.id));
      await failClip(ctx, clip.id, note);
      return step({ ok: false, done: false, note, clipId: clip.id });
    }
  }
  const audioNote = audio.mode !== "original" && (dubUrl || dubBase64) ? `${audio.mode === "hindi" ? "Hindi" : "English"} ${audio.settings.gender} voice mixed in${audio.settings.muteOriginal ? " (original muted)" : `, original sound at ${audio.settings.bgVol}%`}.` : audio.mode !== "original" ? NO_SPEECH_NOTE : audio.settings.mute ? "Original audio muted." : null;
  if (job.captions && !captionsCleared && !captionFetchTried && clipCues(clipForCues).length === 0 && dubScript.length === 0 && job.platform === "youtube" && !job.isLive) {
    try {
      const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
        url: job.sourceUrl,
        cacheDir: cacheDir(ctx),
        quality: "data",
        captionLang: "auto",
        captionsOn: true,
        captionsOnly: true,
        deviceId: job.deviceId ?? undefined
      });
      const fetched = cuesForRange(info.cues, start, end);
      if (fetched.length > 0) {
        clipForCues = {
          ...clip,
          captionCues: JSON.stringify(fetched),
          captionText: fetched.map((c) => c.text).join(`
`)
        };
        await db.update(clips).set({
          captionCues: clipForCues.captionCues,
          captionText: clipForCues.captionText,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id)).catch(() => {
          return;
        });
      }
    } catch {}
  }
  const burnCues = job.captions ? await resolveRenderCues(ctx, job, clipForCues, audio.mode, dubScript) : [];
  const noCaptionFallback = captionsCleared || captionLang !== "auto";
  const wholeLimit = 60;
  const canWhole = clip.attempts === 0 && partsDone === 0 && storedCount === 0 && duration <= wholeLimit && (job.platform !== "upload" || !!sourceBase64);
  if (canWhole) {
    await setJobProgress(ctx, job.id, `Making clip ${clipIndex + 1} of ${totalClips}`, pct(0.25), clipIndex === 0 ? "Downloading only the needed segment, not the full video. The first clip appears in My clips as soon as it is ready." : undefined);
    await db.update(clips).set({
      status: "processing",
      stage: job.isLive ? `Capturing live moment \xB7 downloading ${duration} s` : `Rendering clip \xB7 ${duration} s`,
      statusNote: null,
      attempts: 1,
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
    ctx.invalidateQueries();
    const hookText = clip.hook ?? job.hookTitle ?? "";
    try {
      const res = await ctx.executePrivileged(clipEngine.renderClip, {
        segmentPath: liveCapturePath ?? "",
        segmentBase64: job.platform === "upload" ? sourceBase64 : null,
        urls,
        chunkStartSec: start,
        chunkEndSec: end,
        offsetSec: job.platform === "upload" || liveCapturePath ? start : 0,
        durationSec: duration,
        layout: clip.layout ?? job.layout,
        layoutSettings: clip.layoutSettings ?? job.layoutSettings ?? "{}",
        captionsOn: job.captions,
        captionTemplate: clip.captionTemplate ?? job.captionTemplate,
        captionSettings: clip.captionSettings ?? job.captionSettings ?? "{}",
        cues: burnCues,
        captionLang,
        audioMode: audio.mode,
        noCaptionFallback,
        hook: (clip.hookStyle ?? job.hookStyle) === "none" ? "" : hookText.slice(0, 80),
        hookStyle: clip.hookStyle ?? job.hookStyle,
        hookTemplate: clip.hookTemplate ?? job.hookTemplate,
        hookSettings: clip.hookSettings ?? job.hookSettings,
        watermark: job.watermark ?? "",
        progressBar: job.progressBar,
        normalizeAudio: job.normalizeAudio,
        origGain,
        voiceGain,
        dubUrl,
        dubBase64,
        dubOffsetSec: 0,
        punchZoom: job.punchZoom,
        quality: job.quality,
        cacheDir: cacheDir(ctx),
        outName: `clip-job${job.id}-slot${clip.slotIndex}.mp4`,
        returnBase64: true,
        progressOffsetSec: 0,
        progressTotalSec: duration,
        isLive: job.isLive,
        liveEdgeSq: job.liveEdgeSq,
        liveSegDur: job.liveSegDur,
        liveBackSec: job.liveBackSec + clip.slotIndex * (duration + 10),
        clipDurationSec: duration,
        wholeClip: true,
        deviceId: job.deviceId ?? undefined
      });
      if (res.ok && res.base64) {
        const bytes = decodeBase64(res.base64);
        if (bytes && bytes.length > 0) {
          const videoKey = `clips/${clip.id}/clip-${crypto.randomUUID()}.mp4`;
          await ctx.blobs.put(videoKey, bytes, {
            contentType: "video/mp4",
            public: true
          });
          let coverBlobKey = clip.coverBlobKey;
          if (res.posterBase64) {
            const posterBytes = decodeBase64(res.posterBase64);
            if (posterBytes && posterBytes.length > 0) {
              coverBlobKey = `clips/${clip.id}/cover-${crypto.randomUUID()}.jpg`;
              await ctx.blobs.put(coverBlobKey, posterBytes, {
                contentType: "image/jpeg",
                public: true
              });
            }
          }
          await db.update(clips).set({
            status: "ready",
            stage: "Ready",
            statusNote: [
              audioNote,
              job.captions && !captionsCleared && (res.cuesUsed?.length ?? 0) === 0 ? "No caption track was found for this part of the video, so this clip has no burned captions. Add caption text in the clip editor and re-render." : null
            ].filter(Boolean).join(" ") || null,
            captionCues: (res.cuesUsed?.length ?? 0) > 0 && (audio.mode === "original" || captionLang !== "auto") ? JSON.stringify(res.cuesUsed) : clip.captionCues,
            captionText: (res.cuesUsed?.length ?? 0) > 0 && (audio.mode === "original" || captionLang !== "auto") ? res.cuesUsed.map((c) => c.text).join(`
`) : clip.captionText,
            videoBlobKey: videoKey,
            videoSizeBytes: bytes.length,
            coverBlobKey,
            partsDone: partCount,
            updatedAt: new Date
          }).where(eq(clips.id, clip.id));
          await recomputeJobStatus(ctx, job.id);
          ctx.invalidateQueries();
          return step({
            ok: true,
            done: false,
            note: `Clip ${clipIndex + 1} of ${totalClips} is ready.`,
            clipId: clip.id
          });
        }
      }
      const wholeErr = res.error ?? "";
      const wholeAudioErr = /sound track|came out silent/i.test(wholeErr);
      if (/not arrived from your phone|sound track|came out silent/i.test(wholeErr))
        await db.update(clips).set({ attempts: 0, updatedAt: new Date }).where(eq(clips.id, clip.id));
      if (wholeAudioErr)
        await db.update(clips).set({
          stage: "Getting sound from your phone",
          statusNote: wholeErr,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
      if (!hasPhoneMarker)
        await db.update(jobs).set({ analyzed: false, updatedAt: new Date }).where(eq(jobs.id, job.id));
      return step({
        ok: true,
        done: false,
        note: wholeAudioErr ? wholeErr : hasPhoneMarker ? "Rendering in parts from the phone segment." : "Refreshing stream link and rendering in parts.",
        clipId: clip.id
      });
    } catch (e) {
      if (!hasPhoneMarker)
        await db.update(jobs).set({ analyzed: false, updatedAt: new Date }).where(eq(jobs.id, job.id));
      return step({
        ok: true,
        done: false,
        note: `Refreshing stream link and rendering in parts. (${friendlyError(e instanceof Error ? e.message : "render error")})`,
        clipId: clip.id
      });
    }
  }
  await setJobProgress(ctx, job.id, partIndex === 0 ? `Downloading clip ${clipIndex + 1} of ${totalClips}` : `Rendering clip ${clipIndex + 1} of ${totalClips}`, pct(partIndex / partCount), clipIndex === 0 && partIndex === 0 ? "Downloading only the needed segment, not the full video. The first clip appears in My clips as soon as it is ready." : undefined);
  await db.update(clips).set({
    status: "processing",
    stage: job.isLive ? `Capturing live moment \xB7 part ${partIndex + 1} of ${partCount}` : effectiveQuality !== job.quality ? `Rendering part ${partIndex + 1} of ${partCount} \xB7 fast finish mode` : `Rendering part ${partIndex + 1} of ${partCount}`,
    statusNote: null,
    partsDone,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  ctx.invalidateQueries();
  const hook = clip.hook ?? job.hookTitle ?? "";
  const allCues = burnCues;
  const batch = [partIndex];
  const renderPart = async (idx) => {
    const pStart = start + idx * partSec;
    const pEnd = Math.min(end, pStart + partSec);
    const pDur = pEnd - pStart;
    const offsetInClip = idx * partSec;
    const cues = allCues.filter((c) => c.end > offsetInClip && c.start < offsetInClip + pDur).map((c) => ({
      start: Math.max(0, c.start - offsetInClip),
      end: Math.min(pDur, c.end - offsetInClip),
      text: c.text
    }));
    return ctx.executePrivileged(clipEngine.renderClip, {
      segmentPath: liveCapturePath ?? "",
      segmentBase64: job.platform === "upload" ? sourceBase64 : null,
      urls,
      chunkStartSec: pStart,
      chunkEndSec: pEnd,
      offsetSec: job.platform === "upload" || liveCapturePath ? pStart : 0,
      durationSec: pDur,
      layout: clip.layout ?? job.layout,
      layoutSettings: clip.layoutSettings ?? job.layoutSettings ?? "{}",
      captionsOn: job.captions,
      captionTemplate: clip.captionTemplate ?? job.captionTemplate,
      captionSettings: clip.captionSettings ?? job.captionSettings ?? "{}",
      cues,
      captionLang,
      audioMode: audio.mode,
      noCaptionFallback,
      hook: (clip.hookStyle ?? job.hookStyle) === "none" ? "" : hook.slice(0, 80),
      hookStyle: clip.hookStyle ?? job.hookStyle,
      hookTemplate: clip.hookTemplate ?? job.hookTemplate,
      hookSettings: clip.hookSettings ?? job.hookSettings,
      wholeClip: false,
      watermark: job.watermark ?? "",
      progressBar: job.progressBar,
      normalizeAudio: job.normalizeAudio,
      origGain,
      voiceGain,
      dubUrl,
      dubBase64,
      dubOffsetSec: offsetInClip,
      punchZoom: job.punchZoom,
      quality: effectiveQuality,
      cacheDir: cacheDir(ctx),
      outName: `part-job${job.id}-slot${clip.slotIndex}-p${idx}.mp4`,
      returnBase64: true,
      progressOffsetSec: offsetInClip,
      progressTotalSec: duration,
      isLive: job.isLive,
      liveEdgeSq: job.liveEdgeSq,
      liveSegDur: job.liveSegDur,
      liveBackSec: job.liveBackSec + clip.slotIndex * (duration + 10),
      clipDurationSec: duration,
      deviceId: job.deviceId ?? undefined
    });
  };
  const results = await Promise.all(batch.map(renderPart));
  const res = results.find((r) => !r.ok || !r.base64) ?? results[0];
  if (!res.ok || !res.base64) {
    const err = res.error ?? "Render failed.";
    const audioErr = /sound track|came out silent/i.test(err);
    const blockedErr = /blocking|not arrived from your phone|bot/i.test(err) || audioErr;
    if (job.platform !== "upload" && clip.attempts < (audioErr ? 20 : blockedErr ? 60 : 7)) {
      if (!hasPhoneMarker)
        await db.update(jobs).set({ analyzed: false, updatedAt: new Date }).where(eq(jobs.id, job.id));
      await db.update(clips).set({
        status: "processing",
        stage: audioErr ? "Getting sound from your phone" : blockedErr && job.platform === "youtube" && !job.isLive ? "Getting video from your phone" : job.isLive ? "Capturing live moment" : "Refreshing link",
        statusNote: audioErr ? err : blockedErr && job.platform === "youtube" && !job.isLive ? "YouTube blocks this server, so your phone is sending this part. Keep the app open..." : `Attempt ${clip.attempts + 2}: refreshing the ${job.isLive ? "live feed" : "stream link"} and trying again...`,
        attempts: /not arrived from your phone|sound track|came out silent/i.test(err) ? clip.attempts : clip.attempts + 1,
        updatedAt: new Date
      }).where(eq(clips.id, clip.id));
      ctx.invalidateQueries();
      return step({ ok: true, done: false, note: audioErr ? err : `Retrying automatically. (${friendlyError(err)})` });
    }
    if (job.platform !== "upload" && !blockedErr) {
      const bg = await spawnAgentRenderInternal(ctx, clip.id);
      if (bg.ok)
        return step({
          ok: true,
          done: false,
          note: "Finishing in background.",
          clipId: clip.id
        });
    }
    await failClip(ctx, clip.id, `${friendlyError(err)} It was retried automatically several times. Tap Retry to try again, or paste the VOD link if the stream has ended.`);
    return step({ ok: false, done: false, note: err });
  }
  let storedKeys = [];
  try {
    storedKeys = JSON.parse(clip.partPaths ?? "[]");
  } catch {
    storedKeys = [];
  }
  await Promise.all(batch.map(async (idx, i) => {
    const partBytes = decodeBase64(results[i].base64);
    if (partBytes && partBytes.length > 0) {
      const partKey = `parts/${clip.id}-${idx}-${crypto.randomUUID()}.mp4`;
      await ctx.blobs.put(partKey, partBytes, { contentType: "video/mp4", public: true });
      storedKeys[idx] = partKey;
    }
  }));
  const doneThrough = batch[batch.length - 1] + 1;
  await db.update(clips).set({
    partsDone: doneThrough,
    partPaths: JSON.stringify(storedKeys),
    ...burnCues.length > 0 && (audio.mode === "original" || captionLang !== "auto") ? {
      captionCues: JSON.stringify(burnCues),
      captionText: burnCues.map((c) => c.text).join(`
`)
    } : {},
    stage: doneThrough >= partCount ? "Joining parts" : `Rendered ${doneThrough} of ${partCount} parts`,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  ctx.invalidateQueries();
  return step({
    ok: true,
    done: false,
    note: batch.length > 1 ? `Parts ${batch[0] + 1}-${doneThrough} of ${partCount} rendered.` : `Part ${partIndex + 1} of ${partCount} rendered.`,
    partBase64: null,
    partIndex: doneThrough - 1,
    clipId: clip.id,
    needsJoin: doneThrough >= partCount
  });
}
async function fetchBlobBytes(ctx, key) {
  const candidates = [];
  try {
    candidates.push(await ctx.blobs.getUrl(key, { public: true }));
  } catch {}
  try {
    candidates.push(await ctx.blobs.getUrl(key));
  } catch {}
  for (const url of candidates) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok)
        continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > 0)
        return bytes;
    } catch {
      continue;
    }
  }
  return null;
}
async function joinClipInternal(ctx, clipId, partsBase64) {
  const db = ctx.db();
  const [clip] = await db.select().from(clips).where(eq(clips.id, clipId));
  if (!clip)
    return step({ ok: false, done: true, note: "This clip was not found." });
  const [job] = await db.select().from(jobs).where(eq(jobs.id, clip.jobId));
  if (!job)
    return step({ ok: false, done: true, note: "This clip's job was not found." });
  if (clip.status === "ready" && clip.videoBlobKey)
    return { ok: true, done: true, note: "Clip already ready." };
  if (partsBase64.length === 0) {
    let keys = [];
    try {
      keys = JSON.parse(clip.partPaths ?? "[]").filter((k) => !!k);
    } catch {
      keys = [];
    }
    const fetched = await Promise.all(keys.map((key) => fetchBlobBytes(ctx, key)));
    for (const bytes of fetched) {
      if (!bytes) {
        return step({
          ok: false,
          done: false,
          note: "A rendered part could not be read back. Tap Retry."
        });
      }
      partsBase64.push(encodeBase64(bytes));
    }
  }
  if (partsBase64.length === 0)
    return step({ ok: false, done: false, note: "No rendered parts to join." });
  const res = await ctx.executePrivileged(clipEngine.concatParts, {
    paths: [],
    partsBase64,
    cacheDir: cacheDir(ctx),
    outName: `out-job${job.id}-slot${clip.slotIndex}-${Date.now()}.mp4`,
    final: true
  });
  if (!res.ok || !res.base64) {
    await failClip(ctx, clip.id, res.error ?? "Joining clip parts failed.");
    return { ok: false, done: false, note: res.error ?? "Join failed." };
  }
  const bytes = decodeBase64(res.base64);
  if (!bytes || bytes.length < 1024) {
    await failClip(ctx, clip.id, "The rendered file was empty. Tap Retry.");
    return step({ ok: false, done: false, note: "Empty render." });
  }
  const key = `clips/${job.id}/slot-${clip.slotIndex}-${crypto.randomUUID()}.mp4`;
  await ctx.blobs.put(key, bytes, { contentType: "video/mp4" });
  let coverBlobKey = clip.coverBlobKey;
  if (res.posterBase64) {
    const poster = decodeBase64(res.posterBase64);
    if (poster && poster.length > 0) {
      coverBlobKey = `covers/${job.id}-slot${clip.slotIndex}-${crypto.randomUUID()}.jpg`;
      await ctx.blobs.put(coverBlobKey, poster, { contentType: "image/jpeg" }).catch(() => {
        coverBlobKey = clip.coverBlobKey;
      });
    }
  }
  const cues = clipCues(clip);
  const captionNote = [
    effectiveAudio(job, clip).mode === "original" ? null : clip.dubNote,
    job.captions && cues.length === 0 && !clip.dubScript ? "Captions were not available for this source, so the clip has the hook title only. You can add caption text in the clip editor." : null
  ].filter(Boolean).join(" ") || null;
  await db.update(clips).set({
    status: "ready",
    stage: "Ready",
    statusNote: captionNote,
    videoBlobKey: key,
    videoSizeBytes: bytes.length,
    coverBlobKey,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  const clips2 = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
  const clipIndex = clips2.findIndex((c) => c.id === clip.id);
  await setJobProgress(ctx, job.id, `Clip ${clipIndex + 1} of ${clips2.length} ready`, 14 + (clipIndex + 1) / Math.max(1, clips2.length) * 84, clipIndex + 1 < clips2.length ? `Clip ${clipIndex + 1} is ready in My clips. Making the next one...` : undefined);
  ctx.invalidateQueries();
  const done = await recomputeJobStatus(ctx, job.id);
  return { ok: true, done, note: "Clip ready." };
}
async function processStepInternal(ctx, jobId, focusClipId, heldParts = [], sourceBase64 = null, driverId = null) {
  const db = ctx.db();
  const [job0] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job0)
    return step({ ok: false, done: true, note: "This job was not found." });
  if (driverId) {
    const claim = /^driver:([^:]+):(\d+)$/.exec(job0.agentTaskId ?? "");
    const claimAge = claim ? Date.now() - Number(claim[2]) : Infinity;
    if (claim && claim[1] !== driverId && claimAge < 25000) {
      return step({
        ok: true,
        done: false,
        note: "busy: another tab is making this job"
      });
    }
    if (!claim || claim[1] !== driverId || claimAge > 1e4)
      await db.update(jobs).set({ agentTaskId: `driver:${driverId}:${Date.now()}` }).where(eq(jobs.id, jobId));
  }
  let job = job0;
  if (await isCancelled(ctx, jobId))
    return step({ ok: false, done: true, note: "Cancelled." });
  const clips2 = await db.select().from(clips).where(eq(clips.jobId, jobId)).orderBy(asc(clips.slotIndex));
  const pending = clips2.filter((c) => c.status !== "ready");
  if (pending.length === 0) {
    await recomputeJobStatus(ctx, jobId);
    return step({ ok: true, done: true, note: "All clips are ready." });
  }
  if (pending.every((c) => c.status === "needs_attention" || c.status === "failed") && job.analyzed) {
    await recomputeJobStatus(ctx, jobId);
    return step({ ok: false, done: true, note: "Clips need attention." });
  }
  if (job.status !== "processing") {
    await db.update(jobs).set({
      status: "processing",
      startedAt: job.startedAt ?? new Date,
      finishedAt: null,
      updatedAt: new Date
    }).where(eq(jobs.id, jobId));
    job = { ...job, status: "processing", startedAt: job.startedAt ?? new Date };
    ctx.invalidateQueries();
  }
  if (job.platform === "upload" && !sourceBase64 && job.sourceBlobKey) {
    const bytes = await fetchBlobBytes(ctx, job.sourceBlobKey).catch(() => null);
    if (bytes && bytes.length > 0)
      sourceBase64 = encodeBase64(bytes);
  }
  if (!job.analyzed)
    return analyzeStep(ctx, job, sourceBase64);
  if (focusClipId && !pending.some((c) => c.id === focusClipId)) {
    return step({ ok: true, done: true, note: "Clip lane finished.", clipId: focusClipId });
  }
  const claimed = pending.filter((c) => isPhoneRenderClaimed(c));
  if (focusClipId && claimed.some((c) => c.id === focusClipId)) {
    return step({
      ok: true,
      done: false,
      note: "busy: rendering on your phone",
      clipId: focusClipId
    });
  }
  const unclaimed = pending.filter((c) => !isPhoneRenderClaimed(c));
  const runnable = unclaimed.filter((c) => c.status === "processing" || c.status === "queued");
  if (runnable.length === 0 && !(focusClipId && unclaimed.some((c) => c.id === focusClipId))) {
    if (claimed.length > 0)
      return step({
        ok: true,
        done: false,
        note: "busy: rendering on your phone",
        clipId: claimed[0].id
      });
    await recomputeJobStatus(ctx, jobId);
    return step({ ok: false, done: true, note: "Clips need attention." });
  }
  const target = (focusClipId ? unclaimed.find((c) => c.id === focusClipId) : undefined) ?? runnable[0] ?? unclaimed[0];
  if (target.stage === "Finishing in background" && Date.now() - target.updatedAt.getTime() < 10 * 60 * 1000) {
    return step({
      ok: true,
      done: true,
      note: "Finishing in background.",
      clipId: target.id
    });
  }
  const clipIndex = clips2.findIndex((c) => c.id === target.id);
  const held = heldParts.find((h) => h.clipId === target.id)?.count ?? 0;
  const result = await clipStep(ctx, job, target, clipIndex, clips2.length, held, sourceBase64);
  const done = await recomputeJobStatus(ctx, jobId);
  return { ...result, done };
}
async function generateSuggestionInternal(ctx, jobId) {
  const db = ctx.db();
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job)
    return { ok: false, note: "This job was not found." };
  if (job.seoCaption && (job.hookTitle || job.suggestedHook))
    return { ok: true, note: "Suggestion already saved." };
  const suggestion = await suggestHookAndCaption(ctx, {
    title: job.sourceTitle,
    author: job.sourceAuthor,
    userHook: job.hookTitle
  });
  if (!suggestion.hook && !suggestion.caption)
    return { ok: false, note: "No suggestion yet. The video title is still loading." };
  await db.update(jobs).set({
    suggestedHook: suggestion.hook ?? job.suggestedHook,
    seoCaption: suggestion.caption ?? job.seoCaption,
    updatedAt: new Date
  }).where(eq(jobs.id, jobId));
  const clips2 = await db.select().from(clips).where(eq(clips.jobId, jobId));
  for (const clip of clips2) {
    await db.update(clips).set({
      hook: clip.hook ?? job.hookTitle ?? suggestion.hook,
      seoCaption: clip.seoCaption ?? suggestion.caption,
      updatedAt: new Date
    }).where(eq(clips.id, clip.id));
  }
  ctx.invalidateQueries();
  return { ok: true, note: "Hook and SEO caption suggested." };
}
async function setTrendingState(ctx, status, error, updatedAt) {
  const db = ctx.db();
  const [existing] = await db.select().from(trendingState);
  if (existing) {
    await db.update(trendingState).set({ status, error, updatedAt }).where(eq(trendingState.id, existing.id));
  } else {
    await db.insert(trendingState).values({ id: 1, status, error, updatedAt });
  }
}
var DEFAULT_GAME_BOX = { x: 0, y: 0, w: 0.76, h: 1 };
var DEFAULT_CAM_BOX = { x: 0.78, y: 0.03, w: 0.2, h: 0.3 };
function clampNum(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function sanitizeBox(raw, padFrac = 0) {
  if (!raw)
    return null;
  let { x, y, w, h } = raw;
  if (![x, y, w, h].every((n) => Number.isFinite(n)))
    return null;
  if (Math.max(Math.abs(x), Math.abs(y), Math.abs(w), Math.abs(h)) > 1.5) {
    x /= 100;
    y /= 100;
    w /= 100;
    h /= 100;
  }
  if (w <= 0 || h <= 0)
    return null;
  if (padFrac > 0) {
    x -= w * padFrac;
    y -= h * padFrac;
    w *= 1 + padFrac * 2;
    h *= 1 + padFrac * 2;
  }
  w = clampNum(w, 0.08, 1);
  h = clampNum(h, 0.08, 1);
  x = clampNum(x, 0, 1 - w);
  y = clampNum(y, 0, 1 - h);
  return {
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    w: Math.round(w * 1000) / 1000,
    h: Math.round(h * 1000) / 1000
  };
}
function boxOverlap(a, b) {
  const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ox * oy;
}
function gameBoxBesideCam(cam) {
  const candidates = [
    { x: 0, y: 0, w: cam.x, h: 1 },
    { x: cam.x + cam.w, y: 0, w: 1 - (cam.x + cam.w), h: 1 },
    { x: 0, y: 0, w: 1, h: cam.y },
    { x: 0, y: cam.y + cam.h, w: 1, h: 1 - (cam.y + cam.h) }
  ].filter((b) => b.w >= 0.35 && b.h >= 0.35);
  candidates.sort((a, b) => b.w * b.h - a.w * a.h);
  return sanitizeBox(candidates[0]) ?? { x: 0, y: 0, w: 1, h: 1 };
}
function sanitizeTemplateSettings(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data))
      return raw;
    const banned = new Set([
      "audioMode",
      "audioSettings",
      "captionLang",
      "dubScript",
      "dubNote",
      "dubAudioUrl"
    ]);
    const clean = (obj) => {
      for (const key of Object.keys(obj)) {
        if (banned.has(key))
          delete obj[key];
        else if (obj[key] && typeof obj[key] === "object" && !Array.isArray(obj[key]))
          clean(obj[key]);
      }
    };
    clean(data);
    return JSON.stringify(data);
  } catch {
    return raw;
  }
}
var cueSchema = object({
  start: number2(),
  end: number2(),
  text: string2()
});
var jsonObjectSchema = record(string2(), unknown());
var audioSettingsSchema = object({
  gender: _enum(["male", "female"]),
  speed: number2(),
  voiceVol: number2(),
  bgVol: number2(),
  muteOriginal: boolean2(),
  originalVol: number2(),
  mute: boolean2(),
  censor: boolean2()
});
var phoneRenderSpecSchema = object({
  ok: boolean2(),
  error: string2().nullable(),
  note: string2().nullable(),
  clipId: number2(),
  jobId: number2(),
  url: string2(),
  videoId: string2().nullable(),
  platform: _enum(["youtube", "twitch", "kick", "upload"]),
  startSec: number2(),
  endSec: number2(),
  durationSec: number2(),
  quality: _enum(["data", "fast", "hd"]),
  width: number2(),
  height: number2(),
  layout: layoutSchema,
  layoutSettings: jsonObjectSchema,
  captionsOn: boolean2(),
  captionTemplate: captionTemplateSchema,
  captionSettings: jsonObjectSchema,
  captionLang: string2(),
  cues: array(cueSchema),
  hook: object({
    text: string2(),
    seconds: number2(),
    style: string2(),
    template: string2().nullable(),
    settings: jsonObjectSchema
  }),
  watermark: string2().nullable(),
  progressBar: boolean2(),
  normalizeAudio: boolean2(),
  punchZoom: boolean2(),
  audioMode: _enum(AUDIO_MODES),
  audioSettings: audioSettingsSchema,
  dubLines: array(cueSchema),
  title: string2(),
  seoCaption: string2().nullable(),
  fileName: string2()
});
function emptyPhoneRenderSpec(clipId, error) {
  return {
    ok: false,
    error,
    note: null,
    clipId,
    jobId: 0,
    url: "",
    videoId: null,
    platform: "youtube",
    startSec: 0,
    endSec: 0,
    durationSec: 0,
    quality: "fast",
    width: 720,
    height: 1280,
    layout: "gaming_pro",
    layoutSettings: {},
    captionsOn: false,
    captionTemplate: "bold-yellow",
    captionSettings: {},
    captionLang: "auto",
    cues: [],
    hook: { text: "", seconds: 3, style: "banner", template: null, settings: {} },
    watermark: null,
    progressBar: false,
    normalizeAudio: true,
    punchZoom: false,
    audioMode: "original",
    audioSettings: { ...DEFAULT_AUDIO },
    dubLines: [],
    title: "",
    seoCaption: null,
    fileName: `clipkaro-${clipId}.mp4`
  };
}
function parseJsonObject(raw) {
  if (!raw)
    return {};
  try {
    const data = JSON.parse(raw);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}
function youtubeVideoId2(url) {
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/|clip\/))([A-Za-z0-9_-]{11})/)?.[1] ?? null;
}
function phoneClipFileName(clip, job) {
  const slug = String(clip.hook || clip.title || job.hookTitle || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  return slug ? `clipkaro-${clip.id}-${slug}.mp4` : `clipkaro-${clip.id}.mp4`;
}
function sanitizePhoneFileName(raw) {
  const base = raw.split(/[\\/]/).pop() ?? "";
  let name = base.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^\.+/, "").trim();
  if (!name || name === ".mp4")
    return null;
  if (!/\.mp4$/i.test(name))
    name = `${name.replace(/\.[A-Za-z0-9]{1,5}$/, "")}.mp4`;
  if (name.length > 120)
    name = `${name.slice(0, 116).replace(/-+$/, "")}.mp4`;
  return name;
}
async function phoneRenderClipForCues(ctx, job, clip, start, end) {
  if (clip.captionCues === "[]")
    return clip;
  if (clipCues(clip).length > 0)
    return clip;
  if (job.platform !== "youtube" || job.isLive)
    return clip;
  const db = ctx.db();
  for (;; ) {
    let trackSeen = false;
    let phoneInPlay = false;
    try {
      const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
        url: job.sourceUrl,
        cacheDir: cacheDir(ctx),
        quality: "data",
        captionLang: "auto",
        captionsOn: true,
        captionsOnly: true,
        deviceId: job.deviceId ?? undefined
      });
      trackSeen = info.cues.length > 0;
      phoneInPlay = info.phoneSegment === true;
      const fetched = cuesForRange(info.cues, start, end);
      if (fetched.length > 0) {
        const updated = {
          ...clip,
          captionCues: JSON.stringify(fetched),
          captionText: fetched.map((c) => c.text).join(`
`)
        };
        await db.update(clips).set({
          captionCues: updated.captionCues,
          captionText: updated.captionText,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id)).catch(() => {
          return;
        });
        return updated;
      }
    } catch {}
    if (trackSeen || !phoneInPlay)
      return clip;
    const now = Date.now();
    const startedAt = captionWaitStartedAt.get(job.id) ?? now;
    captionWaitStartedAt.set(job.id, startedAt);
    if (now - startedAt >= CAPTION_WAIT_MS) {
      console.log(`[captions] job ${job.id} clip ${clip.id}: no phone caption track after ${CAPTION_WAIT_MS}ms grace, phone spec without burned captions`);
      return clip;
    }
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
}
async function derivePhoneDubLines(ctx, job, clip, clipForCues, mode, settings) {
  const db = ctx.db();
  let script = parseDubScript(clip.dubScript);
  if (script.length > 0) {
    const joined = script.map((l) => l.text).join(" ");
    const devanagari = (joined.match(/[\u0900-\u097F]/g) ?? []).length;
    const letters = (joined.match(/[A-Za-z\u0900-\u097F]/g) ?? []).length || 1;
    const scriptIsHindi = devanagari / letters > 0.5;
    if (clip.audioMode && clip.audioMode !== mode || mode === "english" && scriptIsHindi || mode === "hindi" && !scriptIsHindi && devanagari === 0)
      script = [];
  }
  if (script.length === 0) {
    let cues = clipCues(clipForCues);
    if (cues.length === 0 && job.platform !== "upload") {
      try {
        const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
          url: job.sourceUrl,
          cacheDir: cacheDir(ctx),
          quality: "data",
          captionLang: "auto",
          captionsOn: true,
          captionsOnly: true,
          deviceId: job.deviceId ?? undefined
        });
        cues = cuesForRange(info.cues, clip.startSec ?? 0, clip.endSec ?? (clip.startSec ?? 0) + 45);
        if (cues.length > 0 && !clip.captionCues) {
          await db.update(clips).set({
            captionCues: JSON.stringify(cues),
            captionText: cues.map((c) => c.text).join(`
`),
            updatedAt: new Date
          }).where(eq(clips.id, clip.id)).catch(() => {
            return;
          });
        }
      } catch {}
    }
    const spoken = mergeCuesToLines(cues);
    if (spoken.length === 0) {
      await db.update(clips).set({ dubNote: NO_SPEECH_NOTE, updatedAt: new Date }).where(eq(clips.id, clip.id)).catch(() => {
        return;
      });
      return { lines: [], note: NO_SPEECH_NOTE };
    }
    script = await translateLines(ctx, spoken, mode, settings.censor);
    await db.update(clips).set({
      dubScript: JSON.stringify(script),
      updatedAt: new Date
    }).where(eq(clips.id, clip.id)).catch(() => {
      return;
    });
  }
  return {
    lines: script.map((l) => ({ ...l, text: enforceScript(l.text, mode) })),
    note: null
  };
}
async function preparePhoneRenderInternal(ctx, clipId, deviceId) {
  const db = ctx.db();
  const owned = await ownClip(ctx, clipId, deviceId);
  if (!owned)
    return emptyPhoneRenderSpec(clipId, "This clip was not found on this device.");
  let { clip, job } = owned;
  if (await isCancelled(ctx, job.id))
    return emptyPhoneRenderSpec(clipId, "This job was cancelled.");
  if (clip.status === "ready")
    return emptyPhoneRenderSpec(clipId, phoneRenderedFileName(clip) ? "This clip is already ready on your phone." : "This clip is already ready.");
  if (job.platform === "upload")
    return emptyPhoneRenderSpec(clipId, "Uploaded videos render on the server, not on the phone.");
  if (job.isLive)
    return emptyPhoneRenderSpec(clipId, "Live clips render on the server, not on the phone.");
  if (!job.analyzed) {
    await analyzeStep(ctx, job);
    const again = await ownClip(ctx, clipId, deviceId);
    if (!again)
      return emptyPhoneRenderSpec(clipId, "This clip was not found on this device.");
    clip = again.clip;
    job = again.job;
    if (clip.status === "ready")
      return emptyPhoneRenderSpec(clipId, "This clip is already ready.");
  }
  const start = clip.startSec;
  const end = clip.endSec;
  if (start === null || end === null || end <= start)
    return emptyPhoneRenderSpec(clipId, clip.statusNote ?? "The best moment for this clip has not been picked yet. Let the server finish checking the link, then try again.");
  await db.update(clips).set({
    status: "processing",
    stage: PHONE_RENDER_STAGE,
    statusNote: "Rendering on your phone. Keep the app open...",
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  await db.update(jobs).set({ status: "processing", finishedAt: null, updatedAt: new Date }).where(eq(jobs.id, job.id));
  ctx.invalidateQueries();
  try {
    const audio = effectiveAudio(job, clip);
    const captionLang = normalizeCaptionLang(job.captionLang);
    const needCues = job.captions || audio.mode !== "original";
    const clipForCues = needCues ? await phoneRenderClipForCues(ctx, job, clip, start, end) : clip;
    let dubLines = [];
    let note = null;
    if (audio.mode === "hindi" || audio.mode === "english") {
      const derived = await derivePhoneDubLines(ctx, job, clip, clipForCues, audio.mode, audio.settings);
      dubLines = derived.lines;
      note = derived.note;
    }
    const cues = job.captions ? await resolveRenderCues(ctx, job, clipForCues, audio.mode, dubLines) : [];
    if (job.captions && cues.length === 0 && clip.captionCues !== "[]")
      note = [
        note,
        "No caption track was found for this part of the video, so this clip has no burned captions. Add caption text in the clip editor and re-render."
      ].filter(Boolean).join(" ");
    if (cues.length > 0 && (audio.mode === "original" || captionLang !== "auto"))
      await db.update(clips).set({
        captionCues: JSON.stringify(cues),
        captionText: cues.map((c) => c.text).join(`
`),
        updatedAt: new Date
      }).where(eq(clips.id, clip.id)).catch(() => {
        return;
      });
    const hookStyle = clip.hookStyle ?? job.hookStyle ?? "banner";
    const hookSettings = parseJsonObject(clip.hookSettings ?? job.hookSettings);
    const hookSecondsRaw = hookSettings.seconds;
    const hookSeconds = Math.min(8, Math.max(1, typeof hookSecondsRaw === "number" ? hookSecondsRaw : 3));
    const title = clip.title ?? job.hookTitle ?? job.sourceTitle ?? `Clip ${clip.slotIndex + 1}`;
    const spec = {
      ok: true,
      error: null,
      note,
      clipId: clip.id,
      jobId: job.id,
      url: job.sourceUrl,
      videoId: job.platform === "youtube" ? youtubeVideoId2(job.sourceUrl) : null,
      platform: job.platform,
      startSec: start,
      endSec: end,
      durationSec: end - start,
      quality: job.quality,
      width: job.quality === "hd" ? 1080 : 720,
      height: job.quality === "hd" ? 1920 : 1280,
      layout: clip.layout ?? job.layout,
      layoutSettings: parseJsonObject(clip.layoutSettings ?? job.layoutSettings),
      captionsOn: job.captions,
      captionTemplate: clip.captionTemplate ?? job.captionTemplate,
      captionSettings: parseJsonObject(clip.captionSettings ?? job.captionSettings),
      captionLang,
      cues,
      hook: {
        text: hookStyle === "none" ? "" : (clip.hook ?? job.hookTitle ?? "").slice(0, 80),
        seconds: hookSeconds,
        style: hookStyle,
        template: clip.hookTemplate ?? job.hookTemplate ?? null,
        settings: hookSettings
      },
      watermark: job.watermark,
      progressBar: job.progressBar,
      normalizeAudio: job.normalizeAudio,
      punchZoom: job.punchZoom,
      audioMode: audio.mode,
      audioSettings: audio.settings,
      dubLines,
      title,
      seoCaption: clip.seoCaption ?? job.seoCaption,
      fileName: phoneClipFileName(clip, job)
    };
    await db.update(clips).set({ updatedAt: new Date }).where(and(eq(clips.id, clip.id), eq(clips.stage, PHONE_RENDER_STAGE))).catch(() => {
      return;
    });
    ctx.invalidateQueries();
    return spec;
  } catch (e) {
    const reason = friendlyError(e instanceof Error ? e.message : "Phone render could not start.");
    await db.update(clips).set({
      status: "queued",
      stage: "Queued",
      statusNote: `Phone render could not start (${reason}) Making it on the server instead \u2014 keep the app open.`,
      updatedAt: new Date
    }).where(and(eq(clips.id, clip.id), eq(clips.stage, PHONE_RENDER_STAGE))).catch(() => {
      return;
    });
    ctx.invalidateQueries();
    return emptyPhoneRenderSpec(clipId, reason);
  }
}
async function jobClipCounts(ctx, jobId) {
  const db = ctx.db();
  const rows = await db.select().from(clips).where(eq(clips.jobId, jobId));
  return {
    readyClips: rows.filter((c) => c.status === "ready").length,
    totalClips: rows.length
  };
}
async function markPhoneRenderedInternal(ctx, clipId, deviceId, rawFileName, sizeBytes) {
  const db = ctx.db();
  const fail = (error) => ({
    ok: false,
    error,
    note: error,
    clipId,
    jobId: 0,
    status: "queued",
    fileName: null,
    savedOnPhone: false,
    readyClips: 0,
    totalClips: 0
  });
  const owned = await ownClip(ctx, clipId, deviceId);
  if (!owned)
    return fail("This clip was not found on this device.");
  const { clip, job } = owned;
  const fileName = sanitizePhoneFileName(rawFileName);
  if (!fileName)
    return fail("The phone file name was not valid.");
  if (await isCancelled(ctx, job.id))
    return fail("This job was cancelled.");
  if (clip.status === "ready" && clip.videoBlobKey) {
    const counts = await jobClipCounts(ctx, job.id);
    return {
      ok: true,
      error: null,
      note: "This clip is already ready on the server.",
      clipId,
      jobId: job.id,
      status: "ready",
      fileName,
      savedOnPhone: false,
      ...counts
    };
  }
  await db.update(clips).set({
    status: "ready",
    stage: "Ready",
    statusNote: `Saved on your phone \xB7 Movies/clipkaro/${fileName}`,
    videoBlobKey: null,
    videoSizeBytes: sizeBytes,
    segmentCachePath: `${PHONE_RENDER_MARKER}${fileName}`,
    partPaths: null,
    chunkPaths: null,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  const clips2 = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
  const clipIndex = clips2.findIndex((c) => c.id === clip.id);
  await setJobProgress(ctx, job.id, `Clip ${clipIndex + 1} of ${clips2.length} ready`, 14 + (clipIndex + 1) / Math.max(1, clips2.length) * 84, clipIndex + 1 < clips2.length ? `Clip ${clipIndex + 1} is ready in My clips. Making the next one...` : undefined);
  await recomputeJobStatus(ctx, job.id);
  ctx.invalidateQueries();
  const counts = await jobClipCounts(ctx, job.id);
  return {
    ok: true,
    error: null,
    note: `Saved on your phone \xB7 Movies/clipkaro/${fileName}`,
    clipId,
    jobId: job.id,
    status: "ready",
    fileName,
    savedOnPhone: true,
    ...counts
  };
}
async function phoneRenderFailedInternal(ctx, clipId, deviceId, rawReason) {
  const db = ctx.db();
  const owned = await ownClip(ctx, clipId, deviceId);
  if (!owned)
    return {
      ok: false,
      error: "This clip was not found on this device.",
      note: "This clip was not found on this device.",
      clipId,
      jobId: 0,
      status: "queued"
    };
  const { clip, job } = owned;
  if (clip.status === "ready")
    return {
      ok: true,
      error: null,
      note: "This clip is already ready.",
      clipId,
      jobId: job.id,
      status: "ready"
    };
  const reason = friendlyError(rawReason.trim() || "Phone render failed.");
  const note = `Phone render could not finish (${reason}) Making it on the server instead \u2014 keep the app open.`;
  await db.update(clips).set({
    status: "queued",
    stage: "Queued",
    statusNote: note,
    attempts: 0,
    partsDone: 0,
    partPaths: null,
    chunkPaths: null,
    segmentCachePath: clip.segmentCachePath?.startsWith(PHONE_RENDER_MARKER) ? null : clip.segmentCachePath,
    updatedAt: new Date
  }).where(eq(clips.id, clip.id));
  await db.update(jobs).set({
    status: "processing",
    stage: "Making on server",
    statusNote: note,
    finishedAt: null,
    updatedAt: new Date
  }).where(eq(jobs.id, job.id));
  ctx.invalidateQueries();
  return { ok: true, error: null, note, clipId, jobId: job.id, status: "queued" };
}
var Actions = {
  listJobs: defineAction({
    description: "Lists this device's clipping jobs, newest first, with status, stage and progress.",
    request: object({ ...authShape }),
    response: object({ jobs: array(jobSchema) }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { jobs: [] };
      const db = ctx.db();
      const rows = await db.select().from(jobs).where(isDirectOwner(ctx) ? or(eq(jobs.deviceId, device), isNull(jobs.deviceId)) : eq(jobs.deviceId, device)).orderBy(desc(jobs.id));
      const mine = rows.map((j) => j.id);
      const allClips = mine.length ? await db.select().from(clips).where(inArray(clips.jobId, mine)) : [];
      return {
        jobs: await Promise.all(rows.map((job) => jobToClient(ctx, job, allClips.filter((c) => c.jobId === job.id))))
      };
    }
  }),
  listClips: defineAction({
    description: "Lists clips (planned, processing and ready) newest first, optionally for one job.",
    request: object({ ...authShape, jobId: number2().int().positive().optional() }),
    response: object({ clips: array(clipSchema) }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { clips: [] };
      const db = ctx.db();
      const jobRows = await db.select().from(jobs).where(isDirectOwner(ctx) ? or(eq(jobs.deviceId, device), isNull(jobs.deviceId)) : eq(jobs.deviceId, device));
      const mine = new Set(jobRows.map((j) => j.id));
      const rows = args.jobId ? mine.has(args.jobId) ? await db.select().from(clips).where(eq(clips.jobId, args.jobId)).orderBy(asc(clips.slotIndex)) : [] : mine.size ? await db.select().from(clips).where(inArray(clips.jobId, [...mine])).orderBy(desc(clips.id)) : [];
      const byId = new Map(jobRows.map((j) => [j.id, j]));
      return {
        clips: await Promise.all(rows.map((clip) => clipToClient(ctx, clip, byId.get(clip.jobId))))
      };
    }
  }),
  createJob: defineAction({
    description: "Creates a clipping job from a YouTube, Twitch or Kick link with layout, caption template and quality settings. Call processJob next to render.",
    request: object({
      ...authShape,
      url: string2().trim().min(1).max(2000),
      knownTitle: string2().max(300).optional(),
      knownDurationSec: number2().int().min(0).max(200000).optional(),
      ...settingsShape
    }),
    response: createJobResponse,
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { ok: false, jobId: null, error: "Please reopen the app and try again." };
      const limit = await deviceJobLimitError(ctx, device);
      if (limit)
        return { ok: false, jobId: null, error: limit };
      const parsed = parseSourceUrl(args.url);
      if (!parsed.ok)
        return { ok: false, jobId: null, error: parsed.error };
      const resolved = resolveSettings(args);
      if ("error" in resolved)
        return { ok: false, jobId: null, error: resolved.error };
      const job = await insertJob(ctx, {
        platform: parsed.platform,
        sourceKind: parsed.kind,
        sourceUrl: parsed.normalizedUrl,
        sourceTitle: args.knownTitle ?? null,
        sourceBlobKey: null,
        sourceCachePath: null,
        sourceDurationSec: args.knownDurationSec ?? null,
        settings: args,
        clipCount: resolved.clipCount,
        clipLengthSec: resolved.clipLengthSec,
        deviceId: device
      });
      return { ok: true, jobId: job.id, error: null };
    }
  }),
  createUploadJob: defineAction({
    description: "Creates a clipping job from a video uploaded from the user's phone. Call processJob next to render.",
    request: object({
      ...authShape,
      fileName: string2().trim().min(1).max(200),
      mimeType: string2().max(100),
      videoBase64: string2().min(1),
      ...settingsShape
    }),
    response: createJobResponse,
    privileged: [clipEngine.saveUpload],
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { ok: false, jobId: null, error: "Please reopen the app and try again." };
      const limit = await deviceJobLimitError(ctx, device);
      if (limit)
        return { ok: false, jobId: null, error: limit };
      const resolved = resolveSettings(args);
      if ("error" in resolved)
        return { ok: false, jobId: null, error: resolved.error };
      if (!args.mimeType.startsWith("video/"))
        return { ok: false, jobId: null, error: "Please upload a video file." };
      const bytes = decodeBase64(args.videoBase64);
      if (!bytes || bytes.length < 1024)
        return { ok: false, jobId: null, error: "The video file did not arrive correctly. Choose it again." };
      if (bytes.length > 60 * 1024 * 1024)
        return {
          ok: false,
          jobId: null,
          error: "This video is larger than 60MB. Upload a smaller file or paste a link."
        };
      const ext = args.mimeType.includes("quicktime") ? "mov" : "mp4";
      const sourceBlobKey = `uploads/${crypto.randomUUID()}.${ext}`;
      await ctx.blobs.put(sourceBlobKey, bytes, { contentType: args.mimeType });
      const saved = await ctx.executePrivileged(clipEngine.saveUpload, {
        cacheDir: cacheDir(ctx),
        fileName: `upload-${Date.now()}.${ext}`,
        base64: args.videoBase64
      });
      if (!saved.ok || !saved.path)
        return { ok: false, jobId: null, error: saved.error ?? "The upload could not be saved." };
      if (args.mode === "manual" && (args.manualEndSec ?? 0) > saved.durationSec + 2)
        return {
          ok: false,
          jobId: null,
          error: `This video is only ${Math.round(saved.durationSec)} seconds long. Pick an end time within the video.`
        };
      const job = await insertJob(ctx, {
        platform: "upload",
        sourceKind: "upload",
        sourceUrl: "",
        sourceTitle: args.fileName,
        sourceBlobKey,
        sourceCachePath: saved.path,
        sourceDurationSec: Math.round(saved.durationSec),
        settings: args,
        clipCount: resolved.clipCount,
        clipLengthSec: resolved.clipLengthSec,
        deviceId: device
      });
      return { ok: true, jobId: job.id, error: null };
    }
  }),
  probeMetaFast: defineAction({
    description: "Fast title/author/thumbnail lookup for a pasted link (YouTube oEmbed), shown while the full probe runs.",
    request: object({ ...authShape, url: string2().trim().min(1).max(2000) }),
    response: object({
      ok: boolean2(),
      title: string2().nullable(),
      author: string2().nullable(),
      thumbnailUrl: string2().nullable(),
      thumbnailBase64: string2().nullable(),
      thumbnailMimeType: string2().nullable()
    }),
    async handler(_ctx, args) {
      const empty = {
        ok: false,
        title: null,
        author: null,
        thumbnailUrl: null,
        thumbnailBase64: null,
        thumbnailMimeType: null
      };
      const parsed = parseSourceUrl(args.url);
      if (!parsed.ok || parsed.platform !== "youtube")
        return empty;
      const vid = parsed.normalizedUrl.match(/([A-Za-z0-9_-]{11})(?:[?&#]|$)/)?.[1] ?? args.url.match(/(?:youtu\.be\/|v=|shorts\/|live\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;
      const thumbnailUrl = vid ? `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg` : null;
      try {
        const [data, thumb] = await Promise.all([
          (async () => {
            const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}&format=json`, { signal: AbortSignal.timeout(4000) });
            if (!res.ok)
              return null;
            return await res.json();
          })().catch(() => null),
          fetchImageBase64(vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : null, 3000)
        ]);
        if (!data && !thumb)
          return { ...empty, thumbnailUrl };
        return {
          ok: true,
          title: data?.title ?? null,
          author: data?.author_name ?? null,
          thumbnailUrl: thumbnailUrl ?? data?.thumbnail_url ?? null,
          thumbnailBase64: thumb?.base64 ?? null,
          thumbnailMimeType: thumb?.mimeType ?? null
        };
      } catch {
        return { ...empty, thumbnailUrl };
      }
    }
  }),
  probeSource: defineAction({
    description: "Reads a stream/video link fully: title, duration, live status, viewers and a real frame for placing the GAME/CAM boxes.",
    request: object({ ...authShape, url: string2().trim().min(1).max(2000) }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      title: string2().nullable(),
      uploader: string2().nullable(),
      durationSec: number2().nullable(),
      isLive: boolean2(),
      viewers: number2().nullable(),
      startedAtSec: number2().nullable(),
      thumbnailUrl: string2().nullable(),
      thumbnailBase64: string2().nullable(),
      thumbnailMimeType: string2().nullable(),
      frameBase64: string2().nullable(),
      frameAtSec: number2().nullable()
    }),
    privileged: [clipEngine.probeSource],
    async handler(ctx, args) {
      const parsed = parseSourceUrl(args.url);
      if (!parsed.ok) {
        return {
          ok: false,
          error: parsed.error,
          title: null,
          uploader: null,
          durationSec: null,
          isLive: false,
          viewers: null,
          startedAtSec: null,
          thumbnailUrl: null,
          thumbnailBase64: null,
          thumbnailMimeType: null,
          frameBase64: null,
          frameAtSec: null
        };
      }
      const info = await ctx.executePrivileged(clipEngine.probeSource, {
        url: parsed.normalizedUrl,
        cacheDir: cacheDir(ctx),
        captionLang: "auto",
        deviceId: args.deviceId
      });
      if (info.ok && info.streamUrls.length > 0) {
        const prior = await loadSourceCacheByUrl(ctx, parsed.normalizedUrl).catch(() => null);
        await saveSourceCache(ctx, parsed.normalizedUrl, "auto", {
          title: info.title,
          uploader: info.uploader,
          durationSec: info.durationSec,
          isLive: info.isLive,
          thumbnailUrl: info.thumbnailUrl,
          streamUrls: info.streamUrls,
          previewUrls: info.previewUrls.length ? info.previewUrls : prior?.previewUrls,
          dataUrls: info.dataUrls.length ? info.dataUrls : prior?.dataUrls,
          heatmap: info.heatmap,
          chapters: info.chapters,
          cues: info.cues,
          liveEdgeSq: info.liveEdgeSq,
          liveSegDur: info.liveSegDur
        }).catch(() => {
          return;
        });
      }
      const thumbVid = args.url.match(/(?:youtu\.be\/|v=|shorts\/|live\/)([A-Za-z0-9_-]{11})/)?.[1];
      const thumb = info.ok ? await fetchImageBase64(thumbVid ? `https://i.ytimg.com/vi/${thumbVid}/hqdefault.jpg` : info.thumbnailUrl) : null;
      return {
        ok: info.ok,
        error: info.error,
        title: info.title,
        uploader: info.uploader,
        durationSec: info.durationSec,
        isLive: info.isLive,
        viewers: info.viewers,
        startedAtSec: info.startedAtSec,
        thumbnailUrl: info.thumbnailUrl,
        thumbnailBase64: thumb?.base64 ?? null,
        thumbnailMimeType: thumb?.mimeType ?? null,
        frameBase64: info.frameBase64,
        frameAtSec: info.frameAtSec
      };
    }
  }),
  detectLayout: defineAction({
    description: "Auto-detects the facecam (CAM) and gameplay/main-video (GAME) regions in a real frame from the video, so the layout boxes start already placed. The user can drag them afterwards.",
    request: object({
      ...authShape,
      frameBase64: string2().min(100).max(3000000),
      mimeType: _enum(["image/jpeg", "image/png"]).default("image/jpeg"),
      title: string2().max(300).optional()
    }),
    response: object({
      ok: boolean2(),
      faceFound: boolean2(),
      gameBox: object({ x: number2(), y: number2(), w: number2(), h: number2() }),
      camBox: object({ x: number2(), y: number2(), w: number2(), h: number2() }),
      suggestedLayout: string2().nullable(),
      confidence: number2(),
      note: string2()
    }),
    async handler(ctx, args) {
      const fallback = {
        ok: false,
        faceFound: false,
        gameBox: DEFAULT_GAME_BOX,
        camBox: DEFAULT_CAM_BOX,
        suggestedLayout: null,
        confidence: 0,
        note: "Auto-detect could not read this frame. Boxes are placed in the usual spots \u2014 drag them to adjust."
      };
      try {
        const out = await ctx.inference.complete([
          "This image is one frame from a video or live stream that will be clipped into a vertical 9:16 short.",
          args.title ? `Video title: "${args.title}"` : "",
          "Find two regions. Coordinates are fractions of the whole image: x and y are the top-left corner (0 = left/top edge, 1 = right/bottom edge), w and h are width and height as fractions.",
          "1. CAM region: if there is a picture-in-picture facecam inset (a small rectangle, usually in a corner, showing the streamer/creator), give the box tightly covering that whole inset rectangle including its background, not just the face. If there is no inset but a real person is clearly visible (podcast, talking head, reaction), give the box around that person's head and shoulders. If no real person is visible, set faceFound to false and camBox to null. Do not mistake game characters, avatars, posters or thumbnail art for a facecam.",
          "2. GAME region: the main content area (gameplay, or the main video if it is not a game). If a facecam inset overlays one corner, the GAME box should be the largest rectangle of main content that does not include the inset. If there is no inset, the GAME box is usually the full frame.",
          "3. suggestedLayout: pick the best vertical layout style for this frame: split (game top, cam bottom), circle_cam or cam_box (full game with small cam overlay), game_only (no person), whole (nothing should be cropped), big_cam (person matters most, game below), cam_top (cam top, game bottom), side_cam, full_cam (person fills the clip).",
          "confidence is 0 to 1 for how sure you are about the CAM region. note is one short plain-English sentence saying what you found, for example where the facecam is."
        ].filter(Boolean).join(`
`), {
          schema: object({
            faceFound: boolean2(),
            camBox: object({ x: number2(), y: number2(), w: number2(), h: number2() }).nullable(),
            gameBox: object({ x: number2(), y: number2(), w: number2(), h: number2() }).nullable(),
            suggestedLayout: _enum([
              "split",
              "circle_cam",
              "game_only",
              "whole",
              "big_cam",
              "cam_box",
              "cam_game",
              "cam_top",
              "free_cam",
              "side_cam",
              "triple",
              "two_cams",
              "full_cam",
              "blur_cam",
              "polaroid",
              "square"
            ]),
            confidence: number2(),
            note: string2()
          }),
          images: [
            {
              dataBase64: args.frameBase64.replace(/^data:[^;]+;base64,/, ""),
              mimeType: args.mimeType,
              filename: "frame.jpg",
              caption: "One frame from the video. Locate the facecam inset and the main gameplay/video region."
            }
          ],
          timeout_secs: 25
        });
        const cam = out.faceFound ? sanitizeBox(out.camBox, 0.04) : null;
        const camUsable = cam !== null && cam.w * cam.h <= 0.72 && cam.w >= 0.07 && cam.h >= 0.07;
        if (!camUsable) {
          return {
            ok: true,
            faceFound: false,
            gameBox: sanitizeBox(out.gameBox) ?? { x: 0, y: 0, w: 1, h: 1 },
            camBox: DEFAULT_CAM_BOX,
            suggestedLayout: out.suggestedLayout,
            confidence: clampNum(out.confidence, 0, 1),
            note: "No facecam found in this frame, so the CAM box is placed in the top-right corner. Drag it if your facecam is somewhere else."
          };
        }
        let game = sanitizeBox(out.gameBox);
        if (!game || boxOverlap(game, cam) > 0.35 * cam.w * cam.h) {
          game = gameBoxBesideCam(cam);
        }
        return {
          ok: true,
          faceFound: true,
          gameBox: game,
          camBox: cam,
          suggestedLayout: out.suggestedLayout,
          confidence: clampNum(out.confidence, 0, 1),
          note: out.note.trim().slice(0, 220) || "Facecam and gameplay detected."
        };
      } catch {
        return fallback;
      }
    }
  }),
  getFilmstrip: defineAction({
    description: "Loads preview thumbnail frames for a 5 or 10 minute window of a video, for the moment picker timeline.",
    request: object({
      ...authShape,
      url: string2().trim().min(1).max(2000),
      startSec: number2().int().min(0).max(86400),
      windowSec: number2().int().min(60).max(900)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      frames: array(object({ atSec: number2(), base64: string2() })),
      tookMs: number2()
    }),
    privileged: [clipEngine.filmstrip],
    async handler(ctx, args) {
      const started = Date.now();
      const parsed = parseSourceUrl(args.url);
      if (!parsed.ok)
        return { ok: false, error: parsed.error, frames: [], tookMs: Date.now() - started };
      const cached = await loadSourceCacheByUrl(ctx, parsed.normalizedUrl).catch(() => null);
      const res = await ctx.executePrivileged(clipEngine.filmstrip, {
        url: parsed.normalizedUrl,
        streamUrls: cached?.previewUrls?.length ? cached.previewUrls : cached?.streamUrls ?? [],
        startSec: args.startSec,
        windowSec: args.windowSec,
        cacheDir: cacheDir(ctx),
        deviceId: args.deviceId
      });
      return { ...res, tookMs: Date.now() - started };
    }
  }),
  getPreviewSegment: defineAction({
    description: "Builds a real playable preview video of the picked moment range and returns its URL, so the editor preview actually plays on the phone. Cached per link and range.",
    request: object({
      ...authShape,
      url: string2().trim().min(1).max(2000),
      startSec: number2().min(0).max(86400),
      endSec: number2().min(1).max(86400)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      videoUrl: string2().nullable(),
      durationSec: number2(),
      previewEndSec: number2(),
      cached: boolean2(),
      tookMs: number2(),
      debug: string2()
    }),
    privileged: [clipEngine.previewSegment],
    async handler(ctx, args) {
      const started = Date.now();
      const parsed = parseSourceUrl(args.url);
      const startSec = Math.floor(args.startSec);
      const previewEndSec = Math.min(Math.ceil(args.endSec), startSec + 15);
      const fail = (error) => ({
        ok: false,
        error,
        videoUrl: null,
        durationSec: 0,
        previewEndSec,
        cached: false,
        tookMs: Date.now() - started,
        debug: ""
      });
      if (!parsed.ok)
        return fail(parsed.error);
      if (previewEndSec <= startSec)
        return fail("End time must be after start time.");
      const key = previewBlobKey(parsed.normalizedUrl, startSec, previewEndSec);
      const existing = await ctx.blobs.head(key).catch(() => null);
      if (existing) {
        const videoUrl = await ctx.blobs.getUrl(key).catch(() => null);
        if (videoUrl) {
          return {
            ok: true,
            error: null,
            videoUrl,
            durationSec: previewEndSec - startSec,
            previewEndSec,
            cached: true,
            tookMs: Date.now() - started,
            debug: "cache-hit"
          };
        }
      }
      const cached = await loadSourceCacheByUrl(ctx, parsed.normalizedUrl).catch(() => null);
      const res = await ctx.executePrivileged(clipEngine.previewSegment, {
        url: parsed.normalizedUrl,
        streamUrls: cached?.previewUrls?.length ? cached.previewUrls : cached?.streamUrls ?? [],
        startSec,
        endSec: previewEndSec,
        cacheDir: cacheDir(ctx),
        deviceId: args.deviceId
      });
      if (!res.ok || !res.base64)
        return fail(res.error ?? "Preview could not be loaded. Tap Retry.");
      const bytes = decodeBase64(res.base64);
      if (!bytes)
        return fail("Preview could not be prepared. Tap Retry.");
      await ctx.blobs.put(key, bytes, { contentType: "video/mp4" });
      const videoUrl = await ctx.blobs.getUrl(key).catch(() => null);
      if (!videoUrl)
        return fail("Preview was made but could not be opened. Tap Retry.");
      return {
        ok: true,
        error: null,
        videoUrl,
        durationSec: res.durationSec,
        previewEndSec,
        cached: false,
        tookMs: Date.now() - started,
        debug: res.debug
      };
    }
  }),
  getLayoutFrame: defineAction({
    description: "Pulls a sharp real frame from the video at the exact moment the user picked, so the GAME/CAM boxes are placed on a clear gameplay shot (never the thumbnail). Cached per link and second.",
    request: object({
      ...authShape,
      url: string2().trim().min(1).max(2000),
      atSec: number2().min(0).max(86400)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      frameBase64: string2().nullable(),
      atSec: number2(),
      cached: boolean2(),
      tookMs: number2(),
      debug: string2()
    }),
    privileged: [clipEngine.layoutFrame],
    async handler(ctx, args) {
      const started = Date.now();
      const atSec = Math.floor(args.atSec);
      const fail = (error) => ({
        ok: false,
        error,
        frameBase64: null,
        atSec,
        cached: false,
        tookMs: Date.now() - started,
        debug: ""
      });
      const parsed = parseSourceUrl(args.url);
      if (!parsed.ok)
        return fail(parsed.error);
      const key = previewBlobKey(parsed.normalizedUrl, atSec, atSec).replace("previews/", "frames/").replace(".mp4", ".jpg");
      const existing = await ctx.blobs.head(key).catch(() => null);
      if (existing) {
        const bytes = await fetchBlobBytes(ctx, key).catch(() => null);
        if (bytes && bytes.length > 2000) {
          return {
            ok: true,
            error: null,
            frameBase64: encodeBase64(bytes),
            atSec,
            cached: true,
            tookMs: Date.now() - started,
            debug: "cache-hit"
          };
        }
      }
      const cached = await loadSourceCacheByUrl(ctx, parsed.normalizedUrl).catch(() => null);
      const res = await ctx.executePrivileged(clipEngine.layoutFrame, {
        url: parsed.normalizedUrl,
        streamUrls: cached?.dataUrls?.length ? cached.dataUrls : cached?.streamUrls ?? [],
        atSec,
        cacheDir: cacheDir(ctx),
        deviceId: args.deviceId
      });
      if (!res.ok || !res.base64)
        return fail(res.error ?? "A sharp frame could not be pulled. Tap Retry.");
      const bytes = decodeBase64(res.base64);
      if (bytes && bytes.length > 2000) {
        await ctx.blobs.put(key, bytes, { contentType: "image/jpeg", public: true }).catch(() => {
          return;
        });
      }
      return {
        ok: true,
        error: null,
        frameBase64: res.base64,
        atSec: res.atSec,
        cached: false,
        tookMs: Date.now() - started,
        debug: res.debug
      };
    }
  }),
  processStep: defineAction({
    description: "Runs ONE step of the fast clip pipeline (analyze the link, or download+render one clip part). Call repeatedly until done; keep returned parts and send them to joinClip when needsJoin is true.",
    request: object({
      ...authShape,
      jobId: number2().int().positive(),
      clipId: number2().int().positive().optional(),
      heldParts: array(object({ clipId: number2().int(), count: number2().int().min(0) })).optional(),
      sourceBase64: string2().optional(),
      driverId: string2().max(64).optional()
    }),
    response: object({
      ok: boolean2(),
      done: boolean2(),
      note: string2(),
      partBase64: string2().nullable(),
      partIndex: number2(),
      clipId: number2(),
      needsJoin: boolean2()
    }),
    privileged: [clipEngine.analyzeSource, clipEngine.renderClip, clipEngine.dubVoice, clipEngine.energyMoments],
    async handler(ctx, args) {
      if (!await ownJob(ctx, args.jobId, args.deviceId))
        return {
          ok: false,
          done: true,
          note: "This job was not found on this device.",
          partBase64: null,
          partIndex: 0,
          clipId: 0,
          needsJoin: false
        };
      return processStepInternal(ctx, args.jobId, args.clipId, args.heldParts ?? [], args.sourceBase64 ?? null, args.driverId ?? null);
    }
  }),
  joinClip: defineAction({
    description: "Joins rendered clip parts (held by the client) into the final MP4 and saves it.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      partsBase64: array(string2()).max(30)
    }),
    response: object({ ok: boolean2(), done: boolean2(), note: string2() }),
    privileged: [clipEngine.concatParts],
    async handler(ctx, args) {
      if (!await ownClip(ctx, args.clipId, args.deviceId))
        return { ok: false, done: true, note: "This clip was not found on this device." };
      return joinClipInternal(ctx, args.clipId, args.partsBase64);
    }
  }),
  joinParts: defineAction({
    description: "Joins two rendered parts into one and returns the merged bytes, so large clips join in small steps.",
    request: object({
      ...authShape,
      partsBase64: array(string2()).length(2)
    }),
    response: object({
      ok: boolean2(),
      base64: string2().nullable(),
      note: string2()
    }),
    privileged: [clipEngine.concatParts],
    async handler(ctx, args) {
      if (!validDeviceId(args.deviceId))
        return { ok: false, base64: null, note: "Please reopen the app and try again." };
      const res = await ctx.executePrivileged(clipEngine.concatParts, {
        paths: [],
        partsBase64: args.partsBase64,
        cacheDir: cacheDir(ctx),
        outName: `merge-${Date.now()}.mp4`
      });
      return {
        ok: res.ok && !!res.base64,
        base64: res.base64,
        note: res.error ?? "Parts joined."
      };
    }
  }),
  markClipFailed: defineAction({
    description: "Marks a clip as needing attention with an honest reason after the client exhausted its join attempts.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      note: string2().min(1).max(300)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      if (!await ownClip(ctx, args.clipId, args.deviceId))
        return { ok: false };
      await failClip(ctx, args.clipId, args.note);
      return { ok: true };
    }
  }),
  preparePhoneRender: defineAction({
    description: "Claims one clip for on-device rendering and returns the full render spec: source url/videoId, range, output size, layout + parsed layoutSettings, caption template/settings with cues already converted to the exact captionLang (clip-relative), hook, watermark, progress bar, audio mode/settings and dub lines for Hindi/English voice. The server driver skips the claimed clip; call markPhoneRendered on success or phoneRenderFailed to fall back to the server render.",
    request: object({
      ...authShape,
      clipId: number2().int().positive()
    }),
    response: phoneRenderSpecSchema,
    privileged: [clipEngine.analyzeSource, clipEngine.energyMoments],
    async handler(ctx, args) {
      return preparePhoneRenderInternal(ctx, args.clipId, args.deviceId);
    }
  }),
  markPhoneRendered: defineAction({
    description: "Marks a clip Ready after the phone rendered it and saved the MP4 to the gallery (Movies/clipkaro/<fileName>). No server blob is stored: listClips reports videoUrl null with savedOnPhone true and phoneFileName set. Job ready counts update like a server render completion.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      fileName: string2().trim().min(1).max(200),
      sizeBytes: number2().int().positive().max(2000000000),
      durationSec: number2().positive().max(3600)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      note: string2(),
      clipId: number2(),
      jobId: number2(),
      status: statusSchema,
      fileName: string2().nullable(),
      savedOnPhone: boolean2(),
      readyClips: number2(),
      totalClips: number2()
    }),
    async handler(ctx, args) {
      return markPhoneRenderedInternal(ctx, args.clipId, args.deviceId, args.fileName, args.sizeBytes);
    }
  }),
  phoneRenderFailed: defineAction({
    description: "Reports that on-device rendering could not finish. The clip goes back to queued for the server render fallback with the reason noted \u2014 never a terminal failure.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      reason: string2().trim().min(1).max(300)
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      note: string2(),
      clipId: number2(),
      jobId: number2(),
      status: statusSchema
    }),
    async handler(ctx, args) {
      return phoneRenderFailedInternal(ctx, args.clipId, args.deviceId, args.reason);
    }
  }),
  joinClipChunk: defineAction({
    description: "Joins a clip's stored parts and returns one chunk of the finished MP4, so large clips never travel in a single payload.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      offset: number2().int().min(0),
      length: number2().int().min(1024).max(2000000)
    }),
    response: object({
      ok: boolean2(),
      base64: string2().nullable(),
      totalBytes: number2(),
      posterBase64: string2().nullable(),
      note: string2()
    }),
    privileged: [clipEngine.concatParts],
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false, base64: null, totalBytes: 0, posterBase64: null, note: "Clip not found." };
      const clip = owned.clip;
      let keys = [];
      try {
        keys = JSON.parse(clip.partPaths ?? "[]").filter((k) => !!k);
      } catch {
        keys = [];
      }
      if (keys.length === 0)
        return { ok: false, base64: null, totalBytes: 0, posterBase64: null, note: "No stored parts to join." };
      const partUrls = [];
      for (const key of keys) {
        try {
          partUrls.push(await ctx.blobs.getUrl(key, { public: true }));
        } catch {
          return { ok: false, base64: null, totalBytes: 0, posterBase64: null, note: "A stored part could not be shared with the join engine." };
        }
      }
      let keysHash = 0;
      for (const k of keys)
        for (let i = 0;i < k.length; i++)
          keysHash = Math.imul(keysHash, 31) + k.charCodeAt(i) >>> 0;
      const res = await ctx.executePrivileged(clipEngine.concatParts, {
        paths: [],
        partsBase64: [],
        partUrls,
        cacheDir: cacheDir(ctx),
        outName: `join-${clip.id}-${keys.length}-${keysHash.toString(16)}.mp4`,
        final: true,
        offset: args.offset,
        length: args.length
      });
      if (res.ok && res.sizeBytes > 0) {
        const pct = Math.min(100, Math.round((args.offset + args.length) / res.sizeBytes * 100));
        await db.update(clips).set({
          stage: `Finishing clip \xB7 ${pct}%`,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id)).catch(() => {
          return;
        });
        ctx.invalidateQueries();
      }
      return {
        ok: res.ok && !!res.base64,
        base64: res.base64,
        totalBytes: res.sizeBytes,
        posterBase64: args.offset === 0 ? res.posterBase64 : null,
        note: res.error ?? "Chunk ready."
      };
    }
  }),
  saveJoinedClip: defineAction({
    description: "Saves the client-assembled finished MP4 for a clip and marks it ready.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      videoBase64: string2().min(1000),
      posterBase64: string2().nullable().optional()
    }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false, note: "Clip not found." };
      const { clip, job } = owned;
      const bytes = decodeBase64(args.videoBase64);
      if (!bytes || bytes.length < 1024)
        return { ok: false, note: "The assembled file was empty." };
      const key = `clips/${job.id}/slot-${clip.slotIndex}-${crypto.randomUUID()}.mp4`;
      await ctx.blobs.put(key, bytes, { contentType: "video/mp4" });
      let coverBlobKey = clip.coverBlobKey;
      if (args.posterBase64) {
        const poster = decodeBase64(args.posterBase64);
        if (poster && poster.length > 0) {
          coverBlobKey = `covers/${job.id}-slot${clip.slotIndex}-${crypto.randomUUID()}.jpg`;
          await ctx.blobs.put(coverBlobKey, poster, { contentType: "image/jpeg" }).catch(() => {
            coverBlobKey = clip.coverBlobKey;
          });
        }
      }
      const cues = clipCues(clip);
      const captionNote = [
        effectiveAudio(job, clip).mode === "original" ? null : clip.dubNote,
        job.captions && cues.length === 0 && !clip.dubScript ? "Captions were not available for this source, so the clip has the hook title only. You can add caption text in the clip editor." : null
      ].filter(Boolean).join(" ") || null;
      await db.update(clips).set({
        status: "ready",
        stage: "Ready",
        statusNote: captionNote,
        videoBlobKey: key,
        videoSizeBytes: bytes.length,
        coverBlobKey,
        updatedAt: new Date
      }).where(eq(clips.id, clip.id));
      await recomputeJobStatus(ctx, job.id);
      ctx.invalidateQueries();
      return { ok: true, note: "Clip ready." };
    }
  }),
  spawnAgentRender: defineAction({
    description: "Hands one clip to the background agent to render and save when the in-app join cannot finish it.",
    request: object({ ...authShape, clipId: number2().int().positive() }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      if (!await ownClip(ctx, args.clipId, args.deviceId))
        return { ok: false, note: "Clip not found." };
      return spawnAgentRenderInternal(ctx, args.clipId);
    }
  }),
  generateSuggestion: defineAction({
    description: "Generates the hook title suggestion and SEO caption for a job in parallel with rendering.",
    request: object({ ...authShape, jobId: number2().int().positive() }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      if (!await ownJob(ctx, args.jobId, args.deviceId))
        return { ok: false, note: "Job not found." };
      return generateSuggestionInternal(ctx, args.jobId);
    }
  }),
  retryJob: defineAction({
    description: "Resets a job for retry: pending clips restart from download, ready clips are kept. Then drive processStep until done.",
    request: object({ ...authShape, jobId: number2().int().positive() }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const job = await ownJob(ctx, args.jobId, args.deviceId);
      if (!job)
        return { ok: false, note: "This job was not found." };
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      for (const clip of jobClips) {
        if (clip.status !== "ready")
          await db.update(clips).set({
            status: "queued",
            stage: "Queued",
            statusNote: null,
            partsDone: 0,
            attempts: 0,
            partPaths: null,
            chunkPaths: null,
            updatedAt: new Date
          }).where(eq(clips.id, clip.id));
      }
      await db.update(jobs).set({
        status: "queued",
        stage: "Queued",
        progressPct: 0,
        analyzed: false,
        isLive: false,
        liveEdgeSq: null,
        liveSegDur: null,
        startedAt: new Date,
        finishedAt: null,
        statusNote: "Retrying. Checking the link again...",
        updatedAt: new Date
      }).where(eq(jobs.id, job.id));
      ctx.invalidateQueries();
      return { ok: true, note: "Retry queued." };
    }
  }),
  cancelJob: defineAction({
    description: "Cancels a job that is queued or processing.",
    request: object({ ...authShape, jobId: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const job = await ownJob(ctx, args.jobId, args.deviceId);
      if (!job)
        return { ok: false };
      await db.update(jobs).set({
        status: "failed",
        stage: "Cancelled",
        statusNote: "Cancelled by you. Tap Retry to run it again.",
        updatedAt: new Date
      }).where(eq(jobs.id, job.id));
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      for (const clip of jobClips) {
        if (clip.status === "queued" || clip.status === "processing")
          await db.update(clips).set({ status: "needs_attention", stage: "Cancelled", statusNote: "Cancelled.", updatedAt: new Date }).where(eq(clips.id, clip.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  duplicateJob: defineAction({
    description: "Duplicates a job with the same source and settings, optionally with a different layout.",
    request: object({
      ...authShape,
      jobId: number2().int().positive(),
      layout: layoutSchema.optional()
    }),
    response: createJobResponse,
    async handler(ctx, args) {
      const db = ctx.db();
      const job = await ownJob(ctx, args.jobId, args.deviceId);
      if (!job)
        return { ok: false, jobId: null, error: "This job was not found." };
      const limit = await deviceJobLimitError(ctx, validDeviceId(args.deviceId) ?? "");
      if (limit)
        return { ok: false, jobId: null, error: limit };
      const copy = await insertJob(ctx, {
        platform: job.platform,
        sourceKind: job.sourceKind,
        sourceUrl: job.sourceUrl,
        sourceTitle: job.sourceTitle,
        sourceBlobKey: job.sourceBlobKey,
        sourceCachePath: job.sourceCachePath,
        sourceDurationSec: job.sourceDurationSec,
        settings: {
          mode: job.mode,
          clipLengthSec: job.clipLengthSec,
          clipCount: job.clipCount,
          manualStartSec: job.manualStartSec ?? undefined,
          manualEndSec: job.manualEndSec ?? undefined,
          layout: args.layout ?? job.layout,
          layoutSettings: job.layoutSettings ?? undefined,
          captions: job.captions,
          captionTemplate: job.captionTemplate,
          captionSettings: job.captionSettings ?? undefined,
          quality: job.quality,
          hookTitle: job.hookTitle ?? undefined,
          hookStyle: job.hookStyle,
          watermark: job.watermark ?? undefined,
          progressBar: job.progressBar,
          normalizeAudio: job.normalizeAudio,
          audioMode: job.audioMode,
          audioSettings: job.audioSettings ?? undefined,
          punchZoom: job.punchZoom,
          liveBackSec: job.liveBackSec,
          captionLang: job.captionLang
        },
        clipCount: job.clipCount,
        clipLengthSec: job.clipLengthSec,
        deviceId: validDeviceId(args.deviceId) ?? job.deviceId ?? ""
      });
      await db.update(jobs).set({
        sourceAuthor: job.sourceAuthor,
        thumbnailBlobKey: job.thumbnailBlobKey,
        suggestedHook: job.suggestedHook,
        seoCaption: job.seoCaption,
        updatedAt: new Date
      }).where(eq(jobs.id, copy.id));
      ctx.invalidateQueries();
      return { ok: true, jobId: copy.id, error: null };
    }
  }),
  rerenderClip: defineAction({
    description: "Queues one clip for re-render with edited trim, layout, caption template/text and hook settings. Then drive processStep with this clipId until done.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      startSec: number2().int().min(0).max(86400).optional(),
      endSec: number2().int().min(1).max(86400).optional(),
      layout: layoutSchema.optional(),
      layoutSettings: string2().max(4000).optional(),
      captionTemplate: captionTemplateSchema.optional(),
      captionSettings: string2().max(2000).optional(),
      captionText: string2().max(6000).optional(),
      captionCues: string2().max(20000).optional(),
      captionsOn: boolean2().optional(),
      hook: string2().trim().max(80).optional(),
      hookStyle: _enum(["banner", "lime", "minimal", "none"]).optional(),
      hookTemplate: captionTemplateSchema.nullable().optional(),
      hookSettings: string2().max(2000).nullable().optional(),
      watermark: string2().trim().max(40).optional(),
      progressBar: boolean2().optional(),
      normalizeAudio: boolean2().optional(),
      audioMode: _enum(AUDIO_MODES).optional(),
      audioSettings: string2().max(1000).optional(),
      captionLang: _enum(["auto", "english", "hindi", "hinglish"]).optional(),
      dubScript: string2().max(20000).optional(),
      punchZoom: boolean2().optional(),
      quality: _enum(["data", "fast", "hd"]).optional()
    }),
    response: object({ ok: boolean2(), note: string2(), jobId: number2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false, note: "This clip was not found.", jobId: null };
      const clip0 = owned.clip;
      const job0 = owned.job;
      const start = args.startSec ?? clip0.startSec ?? 0;
      const end = args.endSec ?? clip0.endSec ?? start + 45;
      if (end <= start || end - start < 3 || end - start > 180)
        return { ok: false, note: "Keep the clip between 3 seconds and 3 minutes.", jobId: null };
      const jobUpdates = {
        status: "processing",
        stage: "Re-rendering",
        finishedAt: null,
        updatedAt: new Date
      };
      if (args.captionsOn !== undefined)
        jobUpdates.captions = args.captionsOn;
      if (args.captionLang !== undefined)
        jobUpdates.captionLang = normalizeCaptionLang(args.captionLang);
      if (args.watermark !== undefined)
        jobUpdates.watermark = args.watermark.trim() ? args.watermark.trim() : null;
      if (args.progressBar !== undefined)
        jobUpdates.progressBar = args.progressBar;
      if (args.normalizeAudio !== undefined)
        jobUpdates.normalizeAudio = args.normalizeAudio;
      if (args.punchZoom !== undefined)
        jobUpdates.punchZoom = args.punchZoom;
      if (args.quality !== undefined && args.quality !== job0.quality) {
        jobUpdates.quality = args.quality;
        jobUpdates.analyzed = false;
      }
      await db.update(jobs).set(jobUpdates).where(eq(jobs.id, job0.id));
      let editedCues;
      let editedText;
      if (args.captionCues !== undefined) {
        try {
          const parsed = JSON.parse(args.captionCues);
          const clean = parsed.filter((c) => c && typeof c.text === "string" && c.text.trim() && c.end > c.start).map((c) => ({
            start: Math.max(0, c.start),
            end: Math.min(end - start, c.end),
            text: c.text.trim()
          })).filter((c) => c.end > c.start).sort((a, b) => a.start - b.start);
          if (clean.length > 0) {
            editedCues = JSON.stringify(clean);
            editedText = clean.map((c) => c.text).join(`
`);
          } else if (args.captionsOn === false) {
            editedCues = "[]";
            editedText = "";
          } else {
            editedCues = undefined;
            editedText = undefined;
          }
        } catch {
          editedCues = undefined;
        }
      }
      const clip0Mode = validAudioMode(clip0.audioMode) ?? validAudioMode(job0.audioMode) ?? "original";
      const finalAudioMode = validAudioMode(args.audioMode) ?? clip0Mode;
      await db.update(clips).set({
        startSec: start,
        endSec: end,
        layout: args.layout ?? clip0.layout,
        layoutSettings: args.layoutSettings ?? clip0.layoutSettings,
        captionTemplate: args.captionTemplate ?? clip0.captionTemplate,
        captionSettings: args.captionSettings ?? clip0.captionSettings,
        captionText: editedText ?? (start === clip0.startSec && end === clip0.endSec ? args.captionText ?? clip0.captionText : args.captionText !== undefined && args.captionText.trim() && args.captionText !== (clip0.captionText ?? "") ? args.captionText : null),
        captionCues: editedCues ?? (start === clip0.startSec && end === clip0.endSec ? clip0.captionCues : null),
        hook: args.hook ?? clip0.hook,
        hookStyle: args.hookStyle ?? clip0.hookStyle,
        hookTemplate: args.hookTemplate !== undefined ? args.hookTemplate : clip0.hookTemplate,
        hookSettings: args.hookSettings !== undefined ? args.hookSettings : clip0.hookSettings,
        audioMode: finalAudioMode,
        audioSettings: args.audioSettings ?? clip0.audioSettings,
        dubScript: finalAudioMode === "original" ? clip0.dubScript : args.dubScript ?? (start === clip0.startSec && end === clip0.endSec && finalAudioMode === clip0Mode ? clip0.dubScript : null),
        dubKey: finalAudioMode !== "original" && (args.dubScript !== undefined || start !== clip0.startSec || end !== clip0.endSec || finalAudioMode !== clip0Mode) ? null : clip0.dubKey,
        dubNote: finalAudioMode === "original" ? null : clip0.dubNote,
        attempts: 0,
        status: "processing",
        stage: "Re-rendering",
        statusNote: null,
        partsDone: 0,
        partPaths: null,
        chunkPaths: start === clip0.startSec && end === clip0.endSec ? clip0.chunkPaths : null,
        updatedAt: new Date
      }).where(eq(clips.id, clip0.id));
      ctx.invalidateQueries();
      return { ok: true, note: "Re-render started.", jobId: job0.id };
    }
  }),
  makeClipCaptions: defineAction({
    description: "Fetches timed caption lines for one clip from the source video's own caption track (Auto/English/Hindi/Hinglish) and saves them on the clip for the Fix captions editor.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      captionLang: _enum(["auto", "english", "hindi", "hinglish"]).default("auto")
    }),
    response: object({
      ok: boolean2(),
      note: string2(),
      cues: array(object({ start: number2(), end: number2(), text: string2() }))
    }),
    privileged: [clipEngine.analyzeSource],
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false, note: "This clip was not found.", cues: [] };
      const { clip, job } = owned;
      if (!job || job.platform === "upload") {
        const existing = clipCues(clip);
        if (job && existing.length > 0) {
          const cues = await convertCuesToLang(ctx, existing, normalizeCaptionLang(args.captionLang));
          await db.update(clips).set({
            captionCues: JSON.stringify(cues),
            captionText: cues.map((c) => c.text).join(`
`),
            updatedAt: new Date
          }).where(eq(clips.id, clip.id));
          await db.update(jobs).set({
            captionLang: normalizeCaptionLang(args.captionLang),
            updatedAt: new Date
          }).where(eq(jobs.id, job.id));
          ctx.invalidateQueries();
          return {
            ok: true,
            note: `${cues.length} caption lines converted. Edit any line, then Export.`,
            cues
          };
        }
        return {
          ok: false,
          note: "Uploaded videos have no caption track to read. Add lines manually below.",
          cues: []
        };
      }
      const start = clip.startSec ?? 0;
      const end = clip.endSec ?? start + 45;
      try {
        const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
          url: job.sourceUrl,
          cacheDir: cacheDir(ctx),
          quality: "data",
          captionLang: args.captionLang,
          captionsOn: true,
          captionsOnly: true,
          deviceId: args.deviceId
        });
        let sourceCues = cuesForRange(info.cues, start, end);
        if (sourceCues.length === 0)
          sourceCues = clipCues(clip);
        if (sourceCues.length === 0)
          return {
            ok: false,
            note: "No caption lines were found for this part in that language. Try another language, or add lines manually.",
            cues: []
          };
        const cues = await convertCuesToLang(ctx, sourceCues, normalizeCaptionLang(args.captionLang));
        await db.update(clips).set({
          captionCues: JSON.stringify(cues),
          captionText: cues.map((c) => c.text).join(`
`),
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        await db.update(jobs).set({
          captionLang: normalizeCaptionLang(args.captionLang),
          updatedAt: new Date
        }).where(eq(jobs.id, job.id));
        ctx.invalidateQueries();
        return {
          ok: true,
          note: `${cues.length} caption lines loaded from the video. Edit any line, then Export.`,
          cues
        };
      } catch {
        return {
          ok: false,
          note: "Captions could not be loaded just now. Try again, or add lines manually.",
          cues: []
        };
      }
    }
  }),
  voiceSample: defineAction({
    description: "Returns a short real sample of the Hindi/English male or female dub voice, generated once and cached.",
    request: object({
      ...authShape,
      lang: _enum(["hindi", "english"]),
      gender: _enum(["male", "female"])
    }),
    response: object({
      ok: boolean2(),
      url: string2().nullable(),
      note: string2()
    }),
    privileged: [clipEngine.dubVoice],
    async handler(ctx, args) {
      const key = `samples/${args.lang}-${args.gender}.mp3`;
      const existing = await ctx.blobs.head(key).catch(() => null);
      if (existing) {
        return {
          ok: true,
          url: await ctx.blobs.getUrl(key).catch(() => null),
          note: "Sample ready."
        };
      }
      const text = args.lang === "hindi" ? "\u0939\u0948\u0932\u094B! \u092E\u0948\u0902 \u0906\u092A\u0915\u0940 \u0915\u094D\u0932\u093F\u092A \u0915\u0940 \u0939\u093F\u0902\u0926\u0940 \u0906\u0935\u093E\u091C\u093C \u0939\u0942\u0901\u0964" : "Hello! I am the English voice for your clip.";
      try {
        const res = await ctx.executePrivileged(clipEngine.dubVoice, {
          lines: [{ start: 0, end: 3.5, text }],
          lang: args.lang === "hindi" ? "hi" : "en",
          gender: args.gender,
          speed: 1,
          durationSec: 3.5,
          cacheDir: cacheDir(ctx),
          deviceId: args.deviceId
        });
        if (!res.ok || !res.base64)
          return { ok: false, url: null, note: res.error ?? "Sample could not be made. Try again." };
        const bytes = decodeBase64(res.base64);
        if (!bytes)
          return { ok: false, url: null, note: "Sample could not be made. Try again." };
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg", public: true });
        return {
          ok: true,
          url: await ctx.blobs.getUrl(key).catch(() => null),
          note: "Sample ready."
        };
      } catch (e) {
        return {
          ok: false,
          url: null,
          note: friendlyError(e instanceof Error ? e.message : "Sample failed.")
        };
      }
    }
  }),
  previewDub: defineAction({
    description: "Generates the Hindi/English dub script and voice track for one existing clip (clipId) or a picked range of a link (url+startSec+endSec), so the user can hear and edit it before rendering. Edited lines regenerate the voice; unchanged dubs are cached.",
    request: object({
      ...authShape,
      clipId: number2().int().positive().optional(),
      url: string2().trim().max(2000).optional(),
      startSec: number2().int().min(0).max(86400).optional(),
      endSec: number2().int().min(1).max(86400).optional(),
      mode: _enum(["hindi", "english"]),
      audioSettings: string2().max(1000).optional(),
      lines: array(object({
        start: number2().min(0),
        end: number2().min(0),
        text: string2().trim().min(1).max(320)
      })).max(40).optional(),
      sourceCues: array(object({
        start: number2().min(0),
        end: number2().min(0),
        text: string2().trim().min(1).max(320)
      })).max(80).optional()
    }),
    response: object({
      ok: boolean2(),
      noSpeech: boolean2(),
      note: string2(),
      script: array(object({ start: number2(), end: number2(), text: string2() })),
      audioUrl: string2().nullable(),
      genMs: number2(),
      cached: boolean2()
    }),
    privileged: [clipEngine.analyzeSource, clipEngine.dubVoice],
    async handler(ctx, args) {
      const settings = parseAudioSettings(args.audioSettings);
      const fail = (note, noSpeech = false) => ({
        ok: false,
        noSpeech,
        note,
        script: [],
        audioUrl: null,
        genMs: 0,
        cached: false
      });
      try {
        if (args.clipId) {
          const owned = await ownClip(ctx, args.clipId, args.deviceId);
          if (!owned)
            return fail("This clip was not found.");
          const { clip, job } = owned;
          const dub = await ensureDub(ctx, job, clip, {
            mode: args.mode,
            settings,
            scriptOverride: args.lines?.length ? args.lines : undefined,
            sourceCues: args.sourceCues?.length ? args.sourceCues : undefined
          });
          if (!dub.ok)
            return fail(dub.note, dub.noSpeech);
          return {
            ok: true,
            noSpeech: false,
            note: dub.note,
            script: dub.script,
            audioUrl: dub.audioKey ? await ctx.blobs.getUrl(dub.audioKey).catch(() => null) : null,
            genMs: dub.genMs,
            cached: dub.cached
          };
        }
        const parsed = args.url ? parseSourceUrl(args.url) : null;
        if (!parsed?.ok || args.startSec === undefined || args.endSec === undefined || args.endSec <= args.startSec)
          return fail("Pick a clip range first, then preview the voice.");
        const duration = args.endSec - args.startSec;
        let script = args.lines?.length ? args.lines.map((l) => ({ ...l, text: enforceScript(l.text, args.mode) })) : [];
        if (script.length === 0) {
          const cached = await loadSourceCacheByUrl(ctx, parsed.normalizedUrl).catch(() => null);
          let cues = args.sourceCues?.length ? args.sourceCues : cached ? cuesForRange(cached.cues, args.startSec, args.endSec) : [];
          if (cues.length === 0) {
            const info = await ctx.executePrivileged(clipEngine.analyzeSource, {
              url: parsed.normalizedUrl,
              cacheDir: cacheDir(ctx),
              quality: "data",
              captionLang: "auto",
              captionsOn: true,
              captionsOnly: true,
              deviceId: args.deviceId
            });
            cues = cuesForRange(info.cues, args.startSec, args.endSec);
          }
          const spoken = mergeCuesToLines(cues);
          if (spoken.length === 0)
            return fail(NO_SPEECH_NOTE, true);
          script = await translateLines(ctx, spoken, args.mode, settings.censor);
        }
        const key = dubKeyFor(args.mode, settings, script, duration);
        const cacheKey = hashText(`${parsed.normalizedUrl}|${args.startSec}|${args.endSec}|${key}`);
        const db = ctx.db();
        const [cachedRow] = await db.select().from(dubCache).where(eq(dubCache.cacheKey, cacheKey));
        if (cachedRow) {
          return {
            ok: true,
            noSpeech: false,
            note: "Voice ready (saved).",
            script: parseDubScript(cachedRow.script).length ? parseDubScript(cachedRow.script) : script,
            audioUrl: await ctx.blobs.getUrl(cachedRow.audioBlobKey).catch(() => null),
            genMs: cachedRow.genMs,
            cached: true
          };
        }
        const res = await ctx.executePrivileged(clipEngine.dubVoice, {
          lines: script,
          lang: args.mode === "hindi" ? "hi" : "en",
          gender: settings.gender,
          speed: settings.speed,
          durationSec: duration,
          cacheDir: cacheDir(ctx),
          deviceId: args.deviceId
        });
        if (!res.ok || !res.base64)
          return fail(res.error ?? "Voice generation failed. Tap Retry.");
        const bytes = decodeBase64(res.base64);
        if (!bytes || bytes.length < 1024)
          return fail("The generated voice was empty. Tap Retry.");
        const audioKey = `dub/preview-${cacheKey}.mp3`;
        await ctx.blobs.put(audioKey, bytes, { contentType: "audio/mpeg", public: true });
        await db.insert(dubCache).values({ cacheKey, script: JSON.stringify(script), audioBlobKey: audioKey, audioBase64: bytes.length <= 1200000 ? res.base64 : null, genMs: res.genMs }).catch(() => {
          return;
        });
        return {
          ok: true,
          noSpeech: false,
          note: `${args.mode === "hindi" ? "Hindi" : "English"} voice ready in ${Math.max(1, Math.round(res.genMs / 1000))}s.`,
          script,
          audioUrl: await ctx.blobs.getUrl(audioKey).catch(() => null),
          genMs: res.genMs,
          cached: false
        };
      } catch (e) {
        return fail(`${friendlyError(e instanceof Error ? e.message : "Voice generation failed.")} Tap Preview voice to retry.`);
      }
    }
  }),
  makeCover: defineAction({
    description: "Creates a cover image for a clip from a frame plus the hook text.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      atSec: number2().min(0).max(600).default(1)
    }),
    response: object({ ok: boolean2(), note: string2() }),
    privileged: [clipEngine.makeCover],
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false, note: "This clip was not found." };
      const { clip, job } = owned;
      const urls = job && job.platform !== "upload" ? parseStringArray(job.sourceUrls) : [];
      if (urls.length === 0)
        return {
          ok: false,
          note: job?.platform === "upload" ? "Covers for uploaded videos need the original file. Re-upload the video to make a cover." : "The stream link expired. Retry the job once, then make the cover."
        };
      const res = await ctx.executePrivileged(clipEngine.makeCover, {
        segmentPath: "",
        sourceBase64: null,
        urls,
        chunkStartSec: (clip.startSec ?? 0) + args.atSec,
        atSec: 0.5,
        hook: clip.hook ?? clip.title ?? "",
        cacheDir: cacheDir(ctx)
      });
      if (!res.ok || !res.base64)
        return { ok: false, note: res.error ?? "Cover could not be created." };
      const bytes = decodeBase64(res.base64);
      if (!bytes)
        return { ok: false, note: "Cover could not be created." };
      const key = `covers/clip${clip.id}-${crypto.randomUUID()}.jpg`;
      await ctx.blobs.put(key, bytes, { contentType: "image/jpeg" });
      await db.update(clips).set({ coverBlobKey: key, updatedAt: new Date }).where(eq(clips.id, clip.id));
      ctx.invalidateQueries();
      return { ok: true, note: "Cover created. Download it from the clip card." };
    }
  }),
  deleteJob: defineAction({
    description: "Deletes a job, its clips and their stored video/thumbnail files. Explicit user action only; clips never auto-expire.",
    request: object({ ...authShape, jobId: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const job = await ownJob(ctx, args.jobId, args.deviceId);
      if (!job)
        return { ok: false };
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      for (const clip of jobClips) {
        if (clip.videoBlobKey)
          await ctx.blobs.delete(clip.videoBlobKey).catch(() => {
            return;
          });
        if (clip.coverBlobKey)
          await ctx.blobs.delete(clip.coverBlobKey).catch(() => {
            return;
          });
      }
      if (job.thumbnailBlobKey)
        await ctx.blobs.delete(job.thumbnailBlobKey).catch(() => {
          return;
        });
      if (job.sourceBlobKey)
        await ctx.blobs.delete(job.sourceBlobKey).catch(() => {
          return;
        });
      await db.delete(clips).where(eq(clips.jobId, job.id));
      await db.delete(jobs).where(eq(jobs.id, job.id));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  deleteClip: defineAction({
    description: "Deletes one clip and its stored video file.",
    request: object({ ...authShape, clipId: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const owned = await ownClip(ctx, args.clipId, args.deviceId);
      if (!owned)
        return { ok: false };
      const clip = owned.clip;
      if (clip.videoBlobKey)
        await ctx.blobs.delete(clip.videoBlobKey).catch(() => {
          return;
        });
      if (clip.coverBlobKey)
        await ctx.blobs.delete(clip.coverBlobKey).catch(() => {
          return;
        });
      await db.delete(clips).where(eq(clips.id, clip.id));
      await recomputeJobStatus(ctx, clip.jobId);
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  updateClipCaption: defineAction({
    description: "Saves the user's edited SEO caption and hashtags for a clip.",
    request: object({
      ...authShape,
      clipId: number2().int().positive(),
      seoCaption: string2().max(2000)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      if (!await ownClip(ctx, args.clipId, args.deviceId))
        return { ok: false };
      const db = ctx.db();
      await db.update(clips).set({
        seoCaption: args.seoCaption.trim() ? args.seoCaption : null,
        updatedAt: new Date
      }).where(eq(clips.id, args.clipId));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  listTemplates: defineAction({
    description: "Lists the user's saved layout and caption templates.",
    request: object({ ...authShape }),
    response: object({
      templates: array(object({
        id: number2(),
        name: string2(),
        kind: _enum(["layout", "caption"]),
        layout: layoutSchema.nullable(),
        settings: string2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { templates: [] };
      const db = ctx.db();
      const rows = await db.select().from(templates).where(isDirectOwner(ctx) ? or(eq(templates.deviceId, device), isNull(templates.deviceId)) : eq(templates.deviceId, device)).orderBy(desc(templates.id));
      return {
        templates: rows.map((row) => ({
          id: row.id,
          name: row.name,
          kind: row.kind,
          layout: row.layout,
          settings: sanitizeTemplateSettings(row.settings),
          createdAt: row.createdAt.toISOString()
        }))
      };
    }
  }),
  saveTemplate: defineAction({
    description: "Saves a layout or caption preset as a reusable template.",
    request: object({
      ...authShape,
      name: string2().trim().min(1).max(60),
      kind: _enum(["layout", "caption"]),
      layout: layoutSchema.optional(),
      settings: string2().max(4000)
    }),
    response: object({ ok: boolean2(), id: number2().nullable() }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { ok: false, id: null };
      const db = ctx.db();
      const [row] = await db.insert(templates).values({
        deviceId: device,
        name: args.name,
        kind: args.kind,
        layout: args.layout ?? null,
        settings: sanitizeTemplateSettings(args.settings)
      }).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? null };
    }
  }),
  renameTemplate: defineAction({
    description: "Renames a saved template.",
    request: object({
      ...authShape,
      id: number2().int().positive(),
      name: string2().trim().min(1).max(60)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { ok: false };
      const db = ctx.db();
      const [owned] = await db.select().from(templates).where(and(eq(templates.id, args.id), eq(templates.deviceId, device)));
      if (!owned)
        return { ok: false };
      await db.update(templates).set({ name: args.name }).where(eq(templates.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  deleteTemplate: defineAction({
    description: "Deletes a saved template.",
    request: object({ ...authShape, id: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const device = validDeviceId(args.deviceId);
      if (!device)
        return { ok: false };
      const db = ctx.db();
      const [owned] = await db.select().from(templates).where(and(eq(templates.id, args.id), eq(templates.deviceId, device)));
      if (!owned)
        return { ok: false };
      await db.delete(templates).where(eq(templates.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  listTrending: defineAction({
    description: "Lists the most recently fetched real live streams for the Trending tab, with fetch status.",
    request: object({ ...authShape }),
    response: object({
      streams: array(object({
        id: number2(),
        platform: _enum(["youtube", "twitch", "kick"]),
        title: string2(),
        streamer: string2(),
        category: string2().nullable(),
        language: string2().nullable(),
        viewers: number2().nullable(),
        url: string2(),
        thumbnailUrl: string2().nullable(),
        startedAt: string2().nullable(),
        kind: string2().nullable(),
        fetchedAt: string2()
      })),
      status: _enum(["idle", "refreshing", "error"]),
      error: string2().nullable(),
      updatedAt: string2().nullable()
    }),
    async handler(ctx) {
      const db = ctx.db();
      const rows = await db.select().from(trendingStreams).orderBy(desc(trendingStreams.viewers));
      const [state] = await db.select().from(trendingState);
      return {
        streams: await Promise.all(rows.map(async (row) => ({
          id: row.id,
          platform: row.platform,
          title: row.title,
          streamer: row.streamer,
          category: row.category,
          language: row.language,
          viewers: row.viewers,
          url: row.url,
          thumbnailUrl: row.thumbnailBlobKey ? await ctx.blobs.getUrl(row.thumbnailBlobKey).catch(() => null) : null,
          startedAt: row.startedAt ? row.startedAt.toISOString() : null,
          kind: row.kind,
          fetchedAt: row.fetchedAt.toISOString()
        }))),
        status: state?.status ?? "idle",
        error: state?.error ?? null,
        updatedAt: state?.updatedAt ? state.updatedAt.toISOString() : null
      };
    }
  }),
  refreshTrending: defineAction({
    description: "Fetches currently-live streams fast (YouTube live catalog across games/podcast/chatting/music/sports/news) and starts a Twitch/Kick supplement fetch.",
    request: object({ ...authShape }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    privileged: [clipEngine.liveCatalog],
    async handler(ctx) {
      const db = ctx.db();
      const [state] = await db.select().from(trendingState);
      const refreshingAge = state?.updatedAt ? Date.now() - state.updatedAt.getTime() : Infinity;
      if (state?.status === "refreshing" && refreshingAge < 20000)
        return { ok: true, error: null };
      if (state?.status === "idle" && refreshingAge < 45000)
        return { ok: true, error: null };
      await setTrendingState(ctx, "refreshing", null, state?.updatedAt ?? null);
      const callbackToken = crypto.randomUUID();
      await db.update(trendingState).set({ callbackToken }).where(eq(trendingState.id, 1)).catch(() => {
        return;
      });
      ctx.invalidateQueries();
      let catalogError = null;
      try {
        const catalog = await ctx.executePrivileged(clipEngine.liveCatalog, {
          cacheDir: cacheDir(ctx)
        });
        if (catalog.ok && catalog.streams.length > 0) {
          const catalogPlatforms = new Set(catalog.streams.map((x) => x.platform));
          const old = await db.select().from(trendingStreams);
          for (const row of old.filter((r) => catalogPlatforms.has(r.platform))) {
            if (row.thumbnailBlobKey)
              await ctx.blobs.delete(row.thumbnailBlobKey).catch(() => {
                return;
              });
            await db.delete(trendingStreams).where(eq(trendingStreams.id, row.id));
          }
          const catalogStreams = catalog.streams.slice(0, 48);
          const thumbKeys = await Promise.all(catalogStreams.map((stream) => stream.thumbnailUrl ? fetchThumbnail(ctx, stream.thumbnailUrl) : Promise.resolve(null)));
          for (const [streamIdx, stream] of catalogStreams.entries()) {
            const thumbnailBlobKey = thumbKeys[streamIdx] ?? null;
            await db.insert(trendingStreams).values({
              platform: stream.platform,
              title: stream.title.slice(0, 300),
              streamer: stream.streamer.slice(0, 120),
              category: stream.category,
              kind: stream.kind,
              language: stream.language,
              viewers: stream.viewers,
              url: stream.url,
              thumbnailBlobKey,
              startedAt: stream.startedAtSec ? new Date(stream.startedAtSec * 1000) : null,
              fetchedAt: new Date
            });
          }
          await setTrendingState(ctx, "idle", null, new Date);
          ctx.invalidateQueries();
        } else {
          catalogError = catalog.error ?? "Live streams could not be fetched.";
        }
      } catch (e) {
        catalogError = e instanceof Error ? e.message : "Live streams could not be fetched.";
      }
      const message = [
        `Fetch currently-live Twitch and Kick streams for the "Clipping Tool" space (slug: clipping-tool) Trending tab, then save them through the space action saveTrending with append: true.`,
        ``,
        `Browse the public live directories \u2014 Twitch (twitch.tv/directory/all sorted by viewers, plus Just Chatting, Podcast/talk shows and top games) and Kick (kick.com/browse, including Just Chatting and slots/IRL if shown). Collect up to 18 streams LIVE right now across both platforms, mixing categories: games (BGMI, Free Fire, GTA, Valorant, Minecraft, PUBG), Podcast, Just Chatting, IRL, Music, Sports, News. Prefer Hindi/Hinglish and English streams.`,
        ``,
        `For each stream record ONLY what you actually observe: platform ("twitch" | "kick"), exact title, streamer/channel name, category/game, kind (one of "Games", "Podcast", "Just Chatting", "IRL", "Music", "Sports", "News"), language if shown, current viewer count as a number (e.g. 64400 for "64.4K"), the stream URL, the thumbnail image URL if visible, and startedMinsAgo as a number if the page shows how long it has been live (e.g. 95 for "1h 35m").`,
        ``,
        `Then call saveTrending {append: true, accessToken: "${callbackToken}", streams: [...]} with those rows. If both directories are blocked or unreachable, call saveTrending {append: true, accessToken: "${callbackToken}", streams: [], error: "<real reason in English>"} instead. NEVER invent streamers, titles, viewer counts or thumbnails. This final saveTrending call is required.`
      ].join(`
`);
      try {
        await ctx.agent.spawnTask(message, {
          expectsAction: "saveTrending",
          dedupeKey: `trending-tk-${Date.now()}`
        });
      } catch {}
      if (catalogError) {
        const rows = await db.select().from(trendingStreams);
        if (rows.length === 0) {
          await setTrendingState(ctx, "error", catalogError, state?.updatedAt ?? null);
        } else {
          await setTrendingState(ctx, "idle", null, state?.updatedAt ?? new Date);
        }
        ctx.invalidateQueries();
        return { ok: rows.length > 0, error: catalogError };
      }
      return { ok: true, error: null };
    }
  }),
  saveTrending: defineAction({
    description: "Callback for the background agent: replaces the Trending list with real fetched live streams, or records why fetching failed.",
    request: object({
      ...authShape,
      streams: array(object({
        platform: _enum(["youtube", "twitch", "kick"]),
        title: string2().min(1).max(300),
        streamer: string2().min(1).max(120),
        category: string2().max(120).optional(),
        kind: string2().max(40).optional(),
        language: string2().max(60).optional(),
        viewers: number2().int().min(0).max(1e8).optional(),
        url: string2().url().max(500),
        thumbnailUrl: string2().url().max(1000).optional(),
        startedMinsAgo: number2().min(0).max(1e5).optional()
      })).max(60),
      error: string2().max(1000).optional(),
      append: boolean2().optional()
    }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const [state] = await db.select().from(trendingState);
      if (!state?.callbackToken || args.accessToken !== state.callbackToken)
        return { ok: false, note: "Not authorized." };
      await db.update(trendingState).set({ callbackToken: null }).where(eq(trendingState.id, state.id)).catch(() => {
        return;
      });
      if (args.streams.length === 0) {
        if (args.append) {
          const rows = await db.select().from(trendingStreams);
          if (rows.length > 0)
            return { ok: true, note: "Supplement unavailable; existing live list kept." };
        }
        await setTrendingState(ctx, "error", args.error ?? "Live streams could not be fetched.", state?.updatedAt ?? null);
        ctx.invalidateQueries();
        return { ok: false, note: "Trending error saved; cached list kept." };
      }
      const old = await db.select().from(trendingStreams);
      const platformsInBatch = new Set(args.streams.map((x) => x.platform));
      for (const row of old) {
        if (args.append && !platformsInBatch.has(row.platform))
          continue;
        if (row.thumbnailBlobKey)
          await ctx.blobs.delete(row.thumbnailBlobKey).catch(() => {
            return;
          });
        await db.delete(trendingStreams).where(eq(trendingStreams.id, row.id));
      }
      for (const stream of args.streams) {
        let thumbnailBlobKey = null;
        if (stream.thumbnailUrl) {
          thumbnailBlobKey = await fetchThumbnail(ctx, stream.thumbnailUrl);
        }
        await db.insert(trendingStreams).values({
          platform: stream.platform,
          title: stream.title,
          streamer: stream.streamer,
          category: stream.category ?? null,
          kind: stream.kind ?? null,
          language: stream.language ?? null,
          viewers: stream.viewers ?? null,
          url: stream.url,
          thumbnailBlobKey,
          startedAt: stream.startedMinsAgo !== undefined ? new Date(Date.now() - stream.startedMinsAgo * 60000) : null,
          fetchedAt: new Date
        });
      }
      await setTrendingState(ctx, "idle", null, new Date);
      ctx.invalidateQueries();
      return { ok: true, note: `${args.streams.length} live streams saved.` };
    }
  }),
  saveClipResult: defineAction({
    description: "Legacy callback: saves one rendered clip file (videoBase64 via $file) or records why that clip failed.",
    request: object({
      ...authShape,
      jobId: number2().int().positive(),
      slotIndex: number2().int().min(0).max(20),
      title: string2().max(200).optional(),
      hook: string2().max(120).optional(),
      startSec: number2().min(0).max(86400).optional(),
      endSec: number2().min(0).max(86400).optional(),
      seoCaption: string2().max(2000).optional(),
      videoBase64: string2().optional(),
      error: string2().max(1000).optional()
    }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const [job] = await db.select().from(jobs).where(eq(jobs.id, args.jobId));
      if (!job || !job.accessToken || args.accessToken !== job.accessToken)
        return { ok: false, note: "Job not found." };
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id)).orderBy(asc(clips.slotIndex));
      let clip = jobClips.find((c) => c.slotIndex === args.slotIndex);
      if (!clip) {
        const [inserted] = await db.insert(clips).values({ jobId: job.id, slotIndex: args.slotIndex, status: "queued" }).returning();
        clip = inserted;
      }
      if (!clip)
        return { ok: false, note: "Clip slot could not be created." };
      if (args.error || !args.videoBase64) {
        await db.update(clips).set({
          status: "needs_attention",
          stage: "Needs attention",
          statusNote: args.error ?? "The rendered file was not received, so this clip is not ready.",
          title: args.title ?? clip.title,
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        await recomputeJobStatus(ctx, job.id);
        ctx.invalidateQueries();
        return { ok: false, note: "Clip marked as needs attention." };
      }
      const bytes = decodeBase64(args.videoBase64);
      if (!bytes || bytes.length < 1024 || bytes.length > 80 * 1024 * 1024) {
        await db.update(clips).set({
          status: "needs_attention",
          stage: "Needs attention",
          statusNote: "The file was empty or too large, so this clip is not ready.",
          updatedAt: new Date
        }).where(eq(clips.id, clip.id));
        await recomputeJobStatus(ctx, job.id);
        ctx.invalidateQueries();
        return { ok: false, note: "Invalid file." };
      }
      const key = `clips/${job.id}/slot-${args.slotIndex}-${crypto.randomUUID()}.mp4`;
      await ctx.blobs.put(key, bytes, { contentType: "video/mp4" });
      await db.update(clips).set({
        status: "ready",
        stage: "Ready",
        statusNote: null,
        title: args.title ?? clip.title,
        hook: args.hook ?? clip.hook,
        startSec: args.startSec !== undefined ? Math.round(args.startSec) : clip.startSec,
        endSec: args.endSec !== undefined ? Math.round(args.endSec) : clip.endSec,
        seoCaption: args.seoCaption ?? clip.seoCaption,
        videoBlobKey: key,
        videoSizeBytes: bytes.length,
        updatedAt: new Date
      }).where(eq(clips.id, clip.id));
      await recomputeJobStatus(ctx, job.id);
      try {
        let fresh = job;
        if (!fresh.sourceTitle && fresh.platform === "youtube" && fresh.sourceUrl) {
          const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(fresh.sourceUrl)}&format=json`, { signal: AbortSignal.timeout(8000) });
          if (res.ok) {
            const data = await res.json();
            const thumbnailBlobKey = fresh.thumbnailBlobKey ?? await fetchThumbnail(ctx, data.thumbnail_url ?? null);
            await db.update(jobs).set({
              sourceTitle: data.title ?? fresh.sourceTitle,
              sourceAuthor: data.author_name ?? fresh.sourceAuthor,
              thumbnailBlobKey,
              updatedAt: new Date
            }).where(eq(jobs.id, job.id));
            fresh = { ...fresh, sourceTitle: data.title ?? fresh.sourceTitle };
          }
        }
        if (!fresh.seoCaption)
          await generateSuggestionInternal(ctx, job.id);
      } catch {}
      ctx.invalidateQueries();
      return { ok: true, note: "Clip saved as ready." };
    }
  }),
  updateJobStatus: defineAction({
    description: "Legacy callback: updates a job's processing status, note and source title/author.",
    request: object({
      ...authShape,
      jobId: number2().int().positive(),
      status: statusSchema,
      note: string2().max(1000).optional(),
      sourceTitle: string2().max(300).optional(),
      sourceAuthor: string2().max(200).optional()
    }),
    response: object({ ok: boolean2(), note: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const [job] = await db.select().from(jobs).where(eq(jobs.id, args.jobId));
      if (!job || !job.accessToken || args.accessToken !== job.accessToken)
        return { ok: false, note: "Job not found." };
      const jobClips = await db.select().from(clips).where(eq(clips.jobId, job.id));
      const readyCount = jobClips.filter((c) => c.status === "ready").length;
      let status = args.status;
      let note = args.note ?? job.statusNote;
      if (status === "ready" && readyCount < jobClips.length) {
        status = "needs_attention";
        note = args.note ?? `Only ${readyCount}/${jobClips.length} clips are ready. The rest did not arrive.`;
      }
      if (jobClips.length > 0 && readyCount === jobClips.length)
        status = "ready";
      if (status === "failed" || status === "needs_attention") {
        for (const clip of jobClips) {
          if (clip.status === "queued" || clip.status === "processing")
            await db.update(clips).set({
              status: "needs_attention",
              stage: "Needs attention",
              statusNote: args.note ?? "Processing stopped.",
              updatedAt: new Date
            }).where(eq(clips.id, clip.id));
        }
      }
      await db.update(jobs).set({
        status,
        statusNote: note,
        sourceTitle: args.sourceTitle ?? job.sourceTitle,
        sourceAuthor: args.sourceAuthor ?? job.sourceAuthor,
        updatedAt: new Date
      }).where(eq(jobs.id, job.id));
      ctx.invalidateQueries();
      return { ok: true, note: `Job status: ${status}` };
    }
  }),
  getUploadBase64: defineAction({
    description: "Legacy helper: returns the phone-uploaded source video for a job as base64.",
    request: object({ ...authShape, jobId: number2().int().positive() }),
    response: object({
      ok: boolean2(),
      fileName: string2().nullable(),
      videoBase64: string2().nullable(),
      error: string2().nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const [job] = await db.select().from(jobs).where(eq(jobs.id, args.jobId));
      if (!job || !job.accessToken || args.accessToken !== job.accessToken || !job.sourceBlobKey)
        return { ok: false, fileName: null, videoBase64: null, error: "Upload not found." };
      const candidates = [];
      try {
        candidates.push(await ctx.blobs.getUrl(job.sourceBlobKey, { public: true }));
      } catch {}
      try {
        candidates.push(await ctx.blobs.getUrl(job.sourceBlobKey));
      } catch {}
      for (const url of candidates) {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
          if (!res.ok)
            continue;
          const bytes = new Uint8Array(await res.arrayBuffer());
          if (bytes.length === 0)
            continue;
          return {
            ok: true,
            fileName: job.sourceTitle,
            videoBase64: encodeBase64(bytes),
            error: null
          };
        } catch {
          continue;
        }
      }
      return {
        ok: false,
        fileName: job.sourceTitle,
        videoBase64: null,
        error: "The uploaded file could not be read back from storage."
      };
    }
  })
};

// server-main.ts
var ROOT = process.env.APP_ROOT ?? (import.meta.dir.endsWith(`${sep}dist-server`) ? dirname(import.meta.dir) : import.meta.dir);
var PORT = Number(process.env.PORT ?? 7860);
var HOST = process.env.HOST ?? "0.0.0.0";
var DATA_DIR = resolve(process.env.DATA_DIR ?? join2(ROOT, "data"));
var BLOB_DIR = join2(DATA_DIR, "blobs");
var CLIENT_DIST = resolve(process.env.CLIENT_DIST ?? join2(ROOT, "client", "dist"));
var PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
mkdirSync2(BLOB_DIR, { recursive: true });
mkdirSync2(join2(DATA_DIR, "cache"), { recursive: true });
var sqlite = new Database2(join2(DATA_DIR, "app.db"), { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA busy_timeout = 8000;");
sqlite.exec("PRAGMA synchronous = FULL;");
sqlite.exec("CREATE TABLE IF NOT EXISTS __hosted_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
function runMigrations() {
  const dir = join2(ROOT, "drizzle");
  const files = readdirSync2(dir).filter((f) => f.endsWith(".sql")).sort();
  const applied = new Set(sqlite.query("SELECT name FROM __hosted_migrations").all().map((r) => r.name));
  const done = [];
  for (const file of files) {
    if (applied.has(file))
      continue;
    const sql = readFileSync2(join2(dir, file), "utf8");
    const statements = sql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    const tx = sqlite.transaction(() => {
      for (const stmt of statements)
        sqlite.exec(stmt);
      sqlite.query("INSERT INTO __hosted_migrations (name, applied_at) VALUES (?, ?)").run(file, Date.now());
    });
    tx();
    done.push(file);
  }
  return done;
}
var migrationsApplied = runMigrations();
var db = drizzle(sqlite, { schema: exports_schema });
var MIME_BY_EXT = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  json: "application/json"
};
function blobPath(key) {
  const clean = normalize(key).replace(/^(\.\.[/\\])+/, "");
  const path = resolve(join2(BLOB_DIR, clean));
  if (path !== BLOB_DIR && !path.startsWith(BLOB_DIR + sep))
    throw new Error(`Invalid blob key: ${key}`);
  return path;
}
function blobContentType(key, path) {
  try {
    const meta = JSON.parse(readFileSync2(`${path}.meta.json`, "utf8"));
    if (meta.contentType)
      return meta.contentType;
  } catch {}
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}
function makeBlobs(origin) {
  return {
    async put(key, bytes, opts) {
      const path = blobPath(key);
      mkdirSync2(dirname(path), { recursive: true });
      const data = typeof bytes === "string" ? Buffer.from(bytes.replace(/^data:[^;]+;base64,/, ""), "base64") : bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
      await Promise.all([
        Bun.write(path, data),
        ...opts?.contentType ? [
          Bun.write(`${path}.meta.json`, JSON.stringify({ contentType: opts.contentType, public: !!opts.public }))
        ] : []
      ]);
      return { key, size: data.byteLength };
    },
    async getUrl(key, _opts) {
      const encoded = key.split("/").map(encodeURIComponent).join("/");
      return `${origin}/blobs/${encoded}`;
    },
    async head(key) {
      const path = blobPath(key);
      if (!existsSync2(path))
        return null;
      const st = statSync2(path);
      return { key, size: st.size, contentType: blobContentType(key, path) };
    },
    async delete(key) {
      const path = blobPath(key);
      await Bun.file(path).delete().catch(() => {
        return;
      });
      await Bun.file(`${path}.meta.json`).delete().catch(() => {
        return;
      });
      return { key, deleted: true };
    }
  };
}
var PROFANITY = [
  [/\bfuck(ing|er|ed)?\b/gi, "freaking"],
  [/\bshit\b/gi, "stuff"],
  [/\bbitch\b/gi, "jerk"],
  [/\bbastard\b/gi, "jerk"],
  [/\basshole\b/gi, "jerk"],
  [/\b(bhenchod|madarchod|chutiya|gaandu|harami|kamina)\b/gi, "yaar"]
];
function censorText(text) {
  let out = text;
  for (const [re, repl] of PROFANITY)
    out = out.replace(re, repl);
  return out;
}
async function googleTranslate(text, target) {
  let lastError = null;
  for (const client of ["dict-chrome-ex", "gtx"]) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=${client}&sl=auto` + `&tl=${target}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        headers: { "user-agent": "Mozilla/5.0" }
      });
      if (!res.ok)
        throw new Error(`translate ${res.status}`);
      const data = await res.json();
      const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : [];
      const out = segments.map((s) => Array.isArray(s) && typeof s[0] === "string" ? s[0] : "").join("").trim();
      if (!out)
        throw new Error("empty translation");
      return out;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error("translate failed");
    }
  }
  throw lastError ?? new Error("translate failed");
}
async function myMemoryTranslate(text, target) {
  const source = /[\u0900-\u097F]/.test(text) ? "hi" : "en";
  if (source === target)
    return text;
  const url = "https://api.mymemory.translated.net/get" + `?q=${encodeURIComponent(text.slice(0, 480))}&langpair=${source}|${target}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok)
    throw new Error(`mymemory ${res.status}`);
  const data = await res.json();
  const out = data.responseData?.translatedText?.trim() ?? "";
  if (!out || /MYMEMORY WARNING/i.test(out))
    throw new Error("mymemory quota");
  return out;
}
async function translateOne(text, target) {
  try {
    return await googleTranslate(text, target);
  } catch {
    return myMemoryTranslate(text, target);
  }
}
async function translateLinesHeuristic(prompt) {
  const target = /into natural spoken Hindi/i.test(prompt) ? "hi" : "en";
  const censor = /Censor swear words/i.test(prompt);
  const input = [];
  for (const line of prompt.split(`
`)) {
    const m = line.match(/^\s*\d+\.\s+(.*\S)\s*$/);
    if (m)
      input.push(m[1]);
  }
  if (input.length === 0)
    throw new Error("No lines found to translate.");
  const prepared = input.map((l) => censor ? censorText(l) : l);
  if (input.length > 1) {
    try {
      const joined = await googleTranslate(prepared.join(`
`), target);
      const parts = joined.split(`
`).map((s) => s.trim());
      if (parts.length === input.length && parts.every(Boolean))
        return { lines: parts.map((p) => censor ? censorText(p) : p) };
    } catch {}
  }
  const out = new Array(input.length).fill("");
  let next = 0;
  const worker = async () => {
    while (next < input.length) {
      const i = next++;
      try {
        out[i] = await translateOne(prepared[i], target);
      } catch {
        out[i] = prepared[i];
      }
      if (censor)
        out[i] = censorText(out[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, input.length) }, worker));
  return { lines: out };
}
function hookAndCaptionHeuristic(prompt) {
  const title = prompt.match(/Video title:\s*"([^"]*)"/)?.[1]?.trim() ?? "";
  const author = prompt.match(/Creator:\s*(.+)/)?.[1]?.trim() ?? "";
  const userHook = prompt.match(/Hook given by the user:\s*"([^"]*)"/)?.[1]?.trim() ?? "";
  const cleanTitle = title.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/#\S+/g, " ").split(/\s*[|\u2022\u00B7]\s*/)[0].replace(/\s+/g, " ").trim();
  const hookSource = userHook || cleanTitle || "Wait For The End";
  const hook = hookSource.replace(/[#@]/g, "").split(/\s+/).slice(0, 7).join(" ").replace(/[.!?,;:]+$/, "").trim() || "Wait For The End";
  const words = cleanTitle.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !["this", "that", "with", "from", "video", "full", "part", "live", "watch"].includes(w));
  const tags = [];
  for (const w of words) {
    const tag = `#${w}`;
    if (!tags.includes(tag))
      tags.push(tag);
    if (tags.length >= 3)
      break;
  }
  for (const tag of ["#shorts", "#viral", "#trending", "#reels", "#clipkaro"]) {
    if (tags.length >= 5)
      break;
    if (!tags.includes(tag))
      tags.push(tag);
  }
  const caption = [
    cleanTitle ? `${cleanTitle.replace(/#/g, "")} \uD83D\uDD25` : `${hook} \uD83D\uDD25`,
    author ? `Best moment from ${author} \u2014 watch till the end!` : "Watch till the end!",
    "Did you expect that ending? Comment below \uD83D\uDC47",
    tags.slice(0, 5).join(" ")
  ].join(`
`);
  return { hook, caption };
}
async function detectFacecamHeuristic(images) {
  const img = images[0];
  if (!img?.dataBase64)
    throw new Error("No frame image.");
  const bytes = Buffer.from(img.dataBase64, "base64");
  const W = 160, H = 90;
  const proc = Bun.spawn(["ffmpeg", "-v", "error", "-i", "pipe:0", "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { stdin: "pipe", stdout: "pipe", stderr: "ignore" });
  proc.stdin.write(bytes);
  await proc.stdin.end();
  const raw = new Uint8Array(await new Response(proc.stdout).arrayBuffer());
  if (raw.length < W * H * 3)
    throw new Error("Frame decode failed.");
  const skin = new Uint8Array(W * H);
  for (let i = 0;i < W * H; i++) {
    const r = raw[i * 3], g = raw[i * 3 + 1], b = raw[i * 3 + 2];
    skin[i] = r > 60 && g > 30 && b > 15 && r > g && r > b && r - b > 18 && Math.abs(r - g) > 8 ? 1 : 0;
  }
  const candidates = [
    { x: 0.72, y: 0.02, w: 0.26, h: 0.42 },
    { x: 0.02, y: 0.02, w: 0.26, h: 0.42 },
    { x: 0.72, y: 0.54, w: 0.26, h: 0.42 },
    { x: 0.02, y: 0.54, w: 0.26, h: 0.42 },
    { x: 0.78, y: 0.02, w: 0.2, h: 0.32 },
    { x: 0.02, y: 0.02, w: 0.2, h: 0.32 },
    { x: 0.68, y: 0, w: 0.32, h: 0.55 },
    { x: 0, y: 0, w: 0.32, h: 0.55 }
  ];
  let best = null;
  for (const c of candidates) {
    let hit = 0, total = 0;
    for (let y = Math.floor(c.y * H);y < (c.y + c.h) * H; y++)
      for (let x = Math.floor(c.x * W);x < (c.x + c.w) * W; x++) {
        total++;
        hit += skin[y * W + x];
      }
    const density = total ? hit / total : 0;
    if (!best || density > best.density)
      best = { box: c, density };
  }
  if (!best || best.density < 0.045)
    return {
      faceFound: false,
      camBox: null,
      gameBox: { x: 0, y: 0, w: 1, h: 1 },
      suggestedLayout: "split",
      confidence: 0.3,
      note: "No clear facecam found in this frame. CAM box placed in the corner \u2014 drag it to adjust."
    };
  const cam = best.box;
  const game = cam.x > 0.5 ? { x: 0, y: 0, w: Math.max(0.5, cam.x - 0.01), h: 1 } : { x: cam.x + cam.w + 0.01, y: 0, w: Math.max(0.5, 1 - cam.x - cam.w - 0.01), h: 1 };
  return {
    faceFound: true,
    camBox: cam,
    gameBox: game,
    suggestedLayout: "split",
    confidence: Math.min(0.9, 0.45 + best.density * 2),
    note: `Facecam auto-detected in the ${cam.x > 0.5 ? "right" : "left"} ${cam.y > 0.4 ? "bottom" : "top"} of the frame. Drag boxes to fine-tune.`
  };
}
async function inferenceComplete(promptInput, opts) {
  const prompt = Array.isArray(promptInput) ? promptInput.filter(Boolean).join(`
`) : String(promptInput ?? "");
  if (opts?.images && opts.images.length > 0)
    return detectFacecamHeuristic(opts.images);
  if (/Translate each numbered spoken line/i.test(prompt))
    return translateLinesHeuristic(prompt);
  if (/punchy hook title/i.test(prompt) || /SEO caption/i.test(prompt))
    return hookAndCaptionHeuristic(prompt);
  throw new Error("Inference is not available on this server for this request.");
}
var actionMap = Actions;
var handlerMap = handlers;
function requestOrigin(req) {
  if (PUBLIC_BASE_URL)
    return PUBLIC_BASE_URL;
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))?.split(",")[0]?.trim();
  let proto = (req.headers.get("x-forwarded-proto") ?? "http").split(",")[0].trim().toLowerCase();
  if (proto !== "https" && proto !== "http")
    proto = "http";
  if (host?.endsWith(".onrender.com"))
    proto = "https";
  if (host)
    return `${proto}://${host}`;
  return `http://127.0.0.1:${PORT}`;
}
var HEAVY_CONTRACTS = new Set([
  "renderClip",
  "previewSegment",
  "layoutFrame",
  "concatParts",
  "dubVoice",
  "downloadChunk",
  "filmstrip",
  "makeCover"
]);
var heavyChains = new Map;
function runHeavy(name, fn) {
  const lane = name === "dubVoice" ? "dub" : "render";
  const prev = heavyChains.get(lane) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  heavyChains.set(lane, run.then(() => {
    return;
  }, () => {
    return;
  }));
  return run;
}
function makeCtx(origin) {
  return {
    db: () => db,
    blobs: makeBlobs(origin),
    invalidateQueries: () => {
      return;
    },
    viewer: { isOwner: false },
    slug: "clipping-tool",
    agent: {
      spawnTask: (message, opts) => spawnTask(message, opts)
    },
    inference: { complete: inferenceComplete },
    executePrivileged: async (contract, args) => {
      const name = contract?.name ?? "";
      const fn = handlerMap[name];
      if (!fn)
        throw new Error(`Unknown privileged contract: ${name || "(unnamed)"}`);
      const parsed = contract.request ? contract.request.parse(args) : args;
      const timeoutMs = contract.timeoutMs ?? 180000;
      const runOnce = async () => {
        let timer;
        try {
          return await Promise.race([
            fn(parsed),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error(`Clip engine step timed out (${name}).`)), timeoutMs);
            })
          ]);
        } finally {
          if (timer)
            clearTimeout(timer);
        }
      };
      if (!HEAVY_CONTRACTS.has(name))
        return runOnce();
      return runHeavy(name, runOnce);
    }
  };
}
async function dispatchRaw(action, rawArgs, origin) {
  const def = actionMap[action];
  if (!def)
    throw Object.assign(new Error(`Unknown action: ${action}`), { status: 404 });
  const args = def.request.parse(rawArgs ?? {});
  return def.handler(makeCtx(origin), args);
}
var jobStepChains = new Map;
function withJobStepLock(jobId, fn) {
  const prev = jobStepChains.get(jobId) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(() => {
    return;
  }, () => {
    return;
  });
  jobStepChains.set(jobId, tail);
  tail.then(() => {
    if (jobStepChains.get(jobId) === tail)
      jobStepChains.delete(jobId);
  });
  return run;
}
async function dispatch(action, rawArgs, origin) {
  const a = rawArgs ?? {};
  if (action === "processStep" && typeof a.jobId === "number")
    return withJobStepLock(a.jobId, () => dispatchRaw(action, rawArgs, origin));
  if (action === "joinClip" && typeof a.clipId === "number") {
    const [clip] = await db.select({ jobId: clips.jobId }).from(clips).where(eq(clips.id, a.clipId));
    if (clip)
      return withJobStepLock(clip.jobId, () => dispatchRaw(action, rawArgs, origin));
  }
  return dispatchRaw(action, rawArgs, origin);
}
var activeDrivers = new Set;
var driverQueue = [];
var runningDrivers = 0;
var MAX_DRIVERS = 1;
var spawnCounts = new Map;
function pumpDrivers() {
  while (runningDrivers < MAX_DRIVERS && driverQueue.length > 0) {
    const job = driverQueue.shift();
    runningDrivers += 1;
    job().catch((e) => console.error("[bg-render]", e)).finally(() => {
      runningDrivers -= 1;
      pumpDrivers();
    });
  }
}
async function markClipNeedsAttention(clipId, note) {
  await db.update(clips).set({ status: "needs_attention", stage: "Needs attention", statusNote: note, updatedAt: new Date }).where(eq(clips.id, clipId));
}
async function driveClipRender(clipId, jobId, accessToken) {
  const origin = PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job || !job.accessToken || job.accessToken !== accessToken) {
    console.error(`[bg-render] clip ${clipId}: job/token mismatch, skipping`);
    return;
  }
  if (!job.deviceId) {
    await markClipNeedsAttention(clipId, "Background render is not available for this clip on this server. Tap Retry.");
    return;
  }
  const deviceId = job.deviceId;
  const [clip0] = await db.select().from(clips).where(eq(clips.id, clipId));
  if (clip0 && clip0.attempts >= 6)
    await db.update(clips).set({ attempts: 3, updatedAt: new Date }).where(eq(clips.id, clipId));
  const gracedDub = new Set;
  let sourceBase64;
  if (job.platform === "upload") {
    const up = await dispatch("getUploadBase64", { jobId, accessToken }, origin).catch(() => null);
    if (up?.ok && up.videoBase64)
      sourceBase64 = up.videoBase64;
  }
  for (let stepNo = 0;stepNo < 80; stepNo++) {
    const [clip] = await db.select().from(clips).where(eq(clips.id, clipId));
    if (!clip)
      return;
    if (clip.status === "ready" && clip.videoBlobKey)
      break;
    if (clip.status === "needs_attention" || clip.status === "failed")
      break;
    if (clip.stage === "Finishing in background")
      await db.update(clips).set({ stage: "Rendering in background", status: "processing", updatedAt: new Date }).where(eq(clips.id, clipId));
    const res = await dispatch("processStep", {
      deviceId,
      jobId,
      clipId,
      heldParts: [{ clipId, count: 99 }],
      ...sourceBase64 ? { sourceBase64 } : {}
    }, origin);
    if (res.needsJoin) {
      await dispatch("joinClip", { deviceId, clipId, partsBase64: [] }, origin);
    }
    const [after] = await db.select().from(clips).where(eq(clips.id, clipId));
    if (after?.status === "ready" && after.videoBlobKey)
      break;
    if (res.done) {
      if (after && after.status !== "needs_attention" && after.status !== "failed") {
        if (after.stage === "Finishing in background")
          continue;
      }
      break;
    }
    if (await waitForPhoneSegment(jobId, clipId) === "giveup")
      break;
    const fresh = await jobAndClips(jobId);
    if (fresh)
      await dubPhoneGrace(fresh.job, fresh.clips, gracedDub);
  }
  const [finalClip] = await db.select().from(clips).where(eq(clips.id, clipId));
  if (finalClip?.status === "ready") {
    await dispatch("generateSuggestion", { deviceId, jobId }, origin).catch(() => {
      return;
    });
    console.log(`[bg-render] clip ${clipId} ready`);
  } else if (finalClip && finalClip.status !== "needs_attention" && finalClip.status !== "failed") {
    await markClipNeedsAttention(clipId, "The background render could not finish on this server. Tap Retry to try again, or upload the video from your phone.");
    console.log(`[bg-render] clip ${clipId} gave up after driver loop`);
  }
}
async function spawnTask(message, opts) {
  if (opts?.expectsAction === "saveTrending") {
    console.log("[spawnTask] trending supplement skipped (no agent standalone)");
    return { ok: true, note: "Trending supplement unavailable standalone; YouTube catalog kept." };
  }
  if (opts?.expectsAction === "saveClipResult") {
    const clipId = Number(opts.dedupeKey?.match(/render-clip-(\d+)-/)?.[1] ?? 0);
    const jobId = Number(message.match(/saveClipResult \{jobId: (\d+)/)?.[1] ?? 0);
    const accessToken = message.match(/accessToken: "([^"]+)"/)?.[1] ?? "";
    if (!clipId || !jobId || !accessToken) {
      console.error("[spawnTask] could not parse render message");
      return { ok: false, note: "Background render could not start." };
    }
    if (activeDrivers.has(clipId))
      return { ok: true, note: "Background render already running." };
    const count = (spawnCounts.get(clipId) ?? 0) + 1;
    spawnCounts.set(clipId, count);
    if (count > 4) {
      await markClipNeedsAttention(clipId, "The background render could not finish on this server. Tap Retry to try again, or upload the video from your phone.").catch(() => {
        return;
      });
      return { ok: false, note: "Background render retries exhausted." };
    }
    activeDrivers.add(clipId);
    driverQueue.push(async () => {
      try {
        await driveClipRender(clipId, jobId, accessToken);
      } finally {
        activeDrivers.delete(clipId);
      }
    });
    pumpDrivers();
    return { ok: true, note: "Background render started." };
  }
  console.log(`[spawnTask] unknown expectsAction=${opts?.expectsAction ?? "?"} ignored`);
  return { ok: true, note: "Ignored standalone." };
}
var activeJobDrivers = new Set;
var jobDriverQueue = [];
var runningJobDrivers = 0;
var MAX_JOB_DRIVERS = 2;
function kickJobDriver(jobId, deviceId, focusClipId) {
  if (!jobId || !deviceId || activeJobDrivers.has(jobId))
    return;
  activeJobDrivers.add(jobId);
  jobDriverQueue.push({ jobId, deviceId, focusClipId });
  pumpJobDrivers();
}
function pumpJobDrivers() {
  while (runningJobDrivers < MAX_JOB_DRIVERS && jobDriverQueue.length > 0) {
    const next = jobDriverQueue.shift();
    runningJobDrivers += 1;
    driveJobContinuous(next.jobId, next.deviceId, next.focusClipId).catch((e) => console.error("[job-driver]", e)).finally(() => {
      runningJobDrivers -= 1;
      activeJobDrivers.delete(next.jobId);
      pumpJobDrivers();
    });
  }
}
function youtubeIdFromUrl(url) {
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1] ?? null;
}
function phoneActivity(deviceId) {
  try {
    if (readPhoneSegMetas().some((m) => m.deviceId === deviceId))
      return true;
  } catch {}
  try {
    if (readdirSync2(join2(PHONE_TTS_DIR, deviceId)).length > 0)
      return true;
  } catch {}
  try {
    if (readdirSync2(PHONE_CAPTIONS_DIR).some((n) => n.includes(`.${deviceId}.`)))
      return true;
  } catch {}
  return false;
}
async function jobAndClips(jobId) {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (!job)
    return null;
  const clips2 = (await db.select().from(clips).where(eq(clips.jobId, jobId))).sort((a, b) => a.slotIndex - b.slotIndex);
  return { job, clips: clips2 };
}
function pendingTarget(clips2, focusClipId) {
  const pending = clips2.filter((c) => c.status !== "ready");
  if (focusClipId)
    return pending.find((c) => c.id === focusClipId) ?? null;
  return pending.find((c) => c.status === "processing" || c.status === "queued") ?? pending[0] ?? null;
}
function phoneSegmentWaitNeeded(job, clips2, focusClipId) {
  if (job.platform !== "youtube" || job.isLive || !job.analyzed)
    return false;
  let urls = [];
  try {
    urls = JSON.parse(job.sourceUrls ?? "[]");
  } catch {
    urls = [];
  }
  if (urls.some((u) => u.startsWith("http")))
    return false;
  const target = pendingTarget(clips2, focusClipId);
  if (!target || target.status === "needs_attention" || target.status === "failed")
    return false;
  if (target.startSec === null || target.endSec === null || target.endSec <= target.startSec)
    return false;
  const mode = target.audioMode ?? job.audioMode;
  const dubPending = mode !== "original" && !target.dubAudioKey && !(target.dubNote ?? "").includes("No speech found");
  if (dubPending)
    return false;
  const vid = youtubeIdFromUrl(job.sourceUrl);
  if (!vid || !job.deviceId)
    return false;
  const wantHeight = job.quality === "hd" ? 1080 : 720;
  const ready = readPhoneSegMetas().some((m) => m.videoId === vid && (!m.deviceId || m.deviceId === job.deviceId) && m.segStartSec <= target.startSec + 0.6 && m.segEndSec >= target.endSec - 0.6 && (m.height || 0) >= wantHeight && existsSync2(join2(PHONE_SEG_DIR, m.videoFile)) && (!!m.muxed || !!m.audioFile && existsSync2(join2(PHONE_SEG_DIR, m.audioFile))));
  if (ready)
    return false;
  return urls.some((u) => u.startsWith("phone://")) || phoneActivity(job.deviceId);
}
async function waitForPhoneSegment(jobId, focusClipId) {
  const deadline = Date.now() + 120000;
  for (;; ) {
    const state = await jobAndClips(jobId);
    if (!state)
      return "giveup";
    if (!phoneSegmentWaitNeeded(state.job, state.clips, focusClipId))
      return "proceed";
    if (Date.now() >= deadline) {
      console.log(`[job-driver] job ${jobId}: phone segment wait timed out`);
      return "giveup";
    }
    await Bun.sleep(300);
  }
}
async function dubPhoneGrace(job, clips2, graced) {
  if (!job.deviceId)
    return;
  const target = clips2.find((c) => {
    const mode = c.audioMode ?? job.audioMode;
    return c.status !== "ready" && mode !== "original" && !c.dubAudioKey && !!c.dubScript && !(c.dubNote ?? "").includes("No speech found");
  });
  if (!target?.dubScript)
    return;
  const graceKey = `${target.id}|${target.dubScript.length}|${target.dubScript.slice(0, 64)}`;
  if (graced.has(graceKey))
    return;
  graced.add(graceKey);
  let lines = [];
  try {
    lines = JSON.parse(target.dubScript);
  } catch {
    return;
  }
  const mode = target.audioMode ?? job.audioMode;
  const lang = mode === "hindi" ? "hi" : "en";
  let gender = "male";
  try {
    const settings = JSON.parse(target.audioSettings ?? job.audioSettings ?? "{}");
    if (settings.gender === "female")
      gender = "female";
  } catch {}
  const hashes = lines.map((l) => (l.text ?? "").replace(/\s+/g, " ").trim().slice(0, 320)).filter(Boolean).map((text) => createHash2("sha256").update(`${lang}|${gender}|${text}`, "utf8").digest("hex"));
  if (hashes.length === 0)
    return;
  const haveCount = () => hashes.filter((h) => phoneTtsStatus(job.deviceId, h).have).length;
  if (haveCount() >= hashes.length)
    return;
  if (!phoneActivity(job.deviceId))
    return;
  const started = Date.now();
  let lastCount = haveCount();
  let lastProgressAt = started;
  while (Date.now() - started < 20000) {
    await Bun.sleep(250);
    const count = haveCount();
    if (count >= hashes.length)
      return;
    if (count > lastCount) {
      lastCount = count;
      lastProgressAt = Date.now();
    }
    if (lastCount === 0 && Date.now() - started > 3000)
      return;
    if (lastCount > 0 && Date.now() - lastProgressAt > 6000)
      return;
  }
}
async function captionsGrace(job, state) {
  if (state.done)
    return;
  state.done = true;
  if (job.platform !== "youtube" || job.isLive || job.analyzed || !job.deviceId || !job.captions && job.audioMode === "original")
    return;
  const vid = youtubeIdFromUrl(job.sourceUrl);
  if (!vid)
    return;
  if (phoneCaptionsStatus(vid, job.deviceId).have)
    return;
  if (!phoneActivity(job.deviceId))
    return;
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    await Bun.sleep(250);
    if (phoneCaptionsStatus(vid, job.deviceId).have)
      return;
  }
}
async function driveJobContinuous(jobId, deviceId, focusClipId) {
  const origin = PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`;
  const initial = await jobAndClips(jobId);
  if (!initial)
    return;
  if (initial.job.deviceId !== deviceId)
    return;
  let uploadSourceBase64;
  if (initial.job.platform === "upload" && initial.job.accessToken) {
    const up = await dispatch("getUploadBase64", { jobId, accessToken: initial.job.accessToken }, PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`).catch(() => null);
    if (up?.ok && up.videoBase64)
      uploadSourceBase64 = up.videoBase64;
  }
  const graced = new Set;
  const captionsState = { done: false };
  let focus = focusClipId;
  const startedAt = Date.now();
  for (let stepNo = 0;stepNo < 400; stepNo++) {
    const state = await jobAndClips(jobId);
    if (!state)
      return;
    const { job, clips: clips2 } = state;
    if (job.status === "failed" && (job.statusNote ?? "").startsWith("Cancelled"))
      return;
    const pending = clips2.filter((c) => c.status === "queued" || c.status === "processing");
    if (pending.length === 0)
      break;
    await captionsGrace(job, captionsState);
    if (await waitForPhoneSegment(jobId, focus) === "giveup")
      return;
    const fresh = await jobAndClips(jobId);
    if (fresh)
      await dubPhoneGrace(fresh.job, fresh.clips, graced);
    const res = await dispatch("processStep", {
      deviceId,
      jobId,
      ...focus ? { clipId: focus, heldParts: [{ clipId: focus, count: 99 }] } : {},
      ...uploadSourceBase64 ? { sourceBase64: uploadSourceBase64 } : {}
    }, origin).catch((e) => {
      console.error(`[job-driver] job ${jobId} step failed:`, e.message);
      return null;
    });
    if (!res)
      return;
    if (res.needsJoin && res.clipId)
      await dispatch("joinClip", { deviceId, clipId: res.clipId, partsBase64: [] }, origin).catch(() => {
        return;
      });
    if (res.done) {
      focus = undefined;
      const after = await jobAndClips(jobId);
      const stillPending = after?.clips.some((c) => c.status === "queued" || c.status === "processing");
      if (!stillPending)
        break;
    }
    if ((res.note ?? "").startsWith("busy:"))
      await Bun.sleep(1000);
  }
  console.log(`[job-driver] job ${jobId} drive finished in ${Math.round((Date.now() - startedAt) / 1000)}s`);
}
function maybeKickJobDriver(action, rawArgs, result) {
  try {
    const a = rawArgs ?? {};
    const r = result ?? {};
    const deviceId = typeof a.deviceId === "string" ? a.deviceId : "";
    if (!deviceId)
      return;
    if ((action === "createJob" || action === "createUploadJob" || action === "duplicateJob") && r.ok === true && typeof r.jobId === "number")
      kickJobDriver(r.jobId, deviceId);
    else if (action === "retryJob" && typeof a.jobId === "number")
      kickJobDriver(a.jobId, deviceId);
    else if (action === "processStep" && typeof a.jobId === "number" && r.done !== true)
      kickJobDriver(a.jobId, deviceId, typeof a.clipId === "number" ? a.clipId : undefined);
    else if (typeof a.clipId === "number" && (action === "rerenderClip" || (action === "phoneRenderFailed" || action === "markPhoneRendered") && r.ok === true || action === "joinClip" && r.done !== true)) {
      const clipId = a.clipId;
      db.select({ jobId: clips.jobId }).from(clips).where(eq(clips.id, clipId)).then(([clip]) => {
        if (clip)
          kickJobDriver(clip.jobId, deviceId, clipId);
      }).catch(() => {
        return;
      });
    }
  } catch {}
}
var STATIC_MIME = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  txt: "text/plain; charset=utf-8",
  map: "application/json"
};
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}
async function serveBlob(req, key) {
  let path;
  try {
    path = blobPath(key);
  } catch {
    return json({ error: "Not found." }, 404);
  }
  const file = Bun.file(path);
  if (!await file.exists())
    return json({ error: "Not found." }, 404);
  const size = file.size;
  const type = blobContentType(key, path);
  let mtimeMs = 0;
  try {
    mtimeMs = statSync2(path).mtimeMs;
  } catch {}
  const etag = `"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`;
  const fileName = (key.split("/").pop() ?? "clip.mp4").replace(/[^A-Za-z0-9._-]/g, "-");
  const wantDownload = new URL(req.url).searchParams.get("download") === "1";
  const baseHeaders = {
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=86400",
    etag,
    ...mtimeMs ? { "last-modified": new Date(mtimeMs).toUTCString() } : {},
    "content-disposition": `${wantDownload ? "attachment" : "inline"}; filename="${fileName}"`
  };
  const ifNoneMatch = req.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch.split(",").map((v) => v.trim().replace(/^W\//, "")).includes(etag))
    return new Response(null, { status: 304, headers: baseHeaders });
  const range = req.headers.get("range");
  const ifRange = req.headers.get("if-range");
  const rangeUsable = !ifRange || ifRange.trim().replace(/^W\//, "") === etag;
  if (range && rangeUsable) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      let start = m[1] ? Number(m[1]) : 0;
      let end = m[2] ? Number(m[2]) : size - 1;
      if (!m[1] && m[2]) {
        start = Math.max(0, size - Number(m[2]));
        end = size - 1;
      }
      end = Math.min(end, size - 1);
      if (start > end || start >= size)
        return new Response(null, {
          status: 416,
          headers: { "content-range": `bytes */${size}`, etag }
        });
      return new Response(req.method === "HEAD" ? null : file.slice(start, end + 1), {
        status: 206,
        headers: {
          ...baseHeaders,
          "content-range": `bytes ${start}-${end}/${size}`,
          "content-length": String(end - start + 1)
        }
      });
    }
  }
  return new Response(req.method === "HEAD" ? null : file, {
    headers: { ...baseHeaders, "content-length": String(size) }
  });
}
async function serveStatic(pathname) {
  const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const path = resolve(join2(CLIENT_DIST, rel));
  if (path.startsWith(CLIENT_DIST + sep) || path === CLIENT_DIST) {
    const file = Bun.file(path);
    if (await file.exists()) {
      const ext = path.split(".").pop()?.toLowerCase() ?? "";
      return new Response(file, {
        headers: {
          "content-type": STATIC_MIME[ext] ?? file.type ?? "application/octet-stream",
          "cache-control": "no-cache"
        }
      });
    }
  }
  const index = Bun.file(join2(CLIENT_DIST, "index.html"));
  if (await index.exists())
    return new Response(index, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }
    });
  return json({ error: "Client build not found. Run: bun run build:client" }, 503);
}
var CACHE_DIR = process.env.CLIPKARO_CACHE_DIR ?? join2(DATA_DIR, "cache");
process.env.CLIPKARO_CACHE_DIR ??= CACHE_DIR;
var PHONE_SEG_DIR = join2(CACHE_DIR, "phone-segments");
var PHONE_SEG_MAX_BYTES = 60 * 1024 * 1024;
var PHONE_SEG_TTL_MS = 24 * 60 * 60 * 1000;
var lastPhoneSegCleanupAt = 0;
function cleanupPhoneSegments() {
  if (Date.now() - lastPhoneSegCleanupAt < 60000)
    return;
  lastPhoneSegCleanupAt = Date.now();
  try {
    mkdirSync2(PHONE_SEG_DIR, { recursive: true });
    const now = Date.now();
    for (const name of readdirSync2(PHONE_SEG_DIR)) {
      try {
        const p = join2(PHONE_SEG_DIR, name);
        if (now - statSync2(p).mtimeMs > PHONE_SEG_TTL_MS)
          unlinkSync(p);
      } catch {}
    }
  } catch {}
}
var phoneSegMetaCache = null;
function readPhoneSegMetas() {
  let mtimeMs = 0;
  try {
    mtimeMs = statSync2(PHONE_SEG_DIR).mtimeMs;
  } catch {
    return [];
  }
  if (phoneSegMetaCache && phoneSegMetaCache.mtimeMs === mtimeMs)
    return phoneSegMetaCache.metas;
  let metas = [];
  try {
    metas = readdirSync2(PHONE_SEG_DIR).filter((n) => n.endsWith(".json")).map((n) => {
      try {
        return JSON.parse(readFileSync2(join2(PHONE_SEG_DIR, n), "utf8"));
      } catch {
        return null;
      }
    }).filter((m) => !!m && !!m.videoFile);
  } catch {
    metas = [];
  }
  phoneSegMetaCache = { mtimeMs, metas };
  return metas;
}
async function handlePhoneSegment(req, url) {
  const q = url.searchParams;
  if (req.method === "GET") {
    const videoId = q.get("videoId") ?? "";
    const start = Number(q.get("start"));
    const end = Number(q.get("end"));
    const wantHeight = Number(q.get("height") ?? 0);
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !Number.isFinite(start) || !Number.isFinite(end))
      return json({ error: "Bad request." }, 400);
    const segDeviceId = q.get("deviceId") ?? "";
    const have = readPhoneSegMetas().some((m) => m.videoId === videoId && (!segDeviceId || !m.deviceId || m.deviceId === segDeviceId) && m.segStartSec <= start + 0.6 && m.segEndSec >= end - 0.6 && (wantHeight <= 0 || (m.height || 0) >= wantHeight) && existsSync2(join2(PHONE_SEG_DIR, m.videoFile)) && (!!m.muxed || !!m.audioFile && existsSync2(join2(PHONE_SEG_DIR, m.audioFile))));
    return json({ ok: true, have });
  }
  if (req.method !== "POST")
    return json({ error: "Not found." }, 404);
  const videoId = q.get("videoId") ?? "";
  const deviceId = q.get("deviceId") ?? "";
  const kind = q.get("kind") ?? "";
  const key = q.get("key") ?? "";
  const startSec = Number(q.get("start"));
  const endSec = Number(q.get("end"));
  const segStartSec = Number(q.get("segStart"));
  const segEndSec = Number(q.get("segEnd"));
  const audioSegStartSec = Number(q.get("audioSegStart") ?? q.get("segStart"));
  const height = Number(q.get("height") ?? 0);
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !/^[A-Za-z0-9-]{8,80}$/.test(deviceId) || kind !== "video" && kind !== "audio" || !/^[A-Za-z0-9-]{8,64}$/.test(key) || ![startSec, endSec, segStartSec, segEndSec].every(Number.isFinite) || endSec <= startSec || endSec - startSec > 400 || segStartSec > startSec + 1 || segEndSec < endSec - 1)
    return json({ error: "Bad segment request." }, 400);
  const capped = await readBodyCapped(req, PHONE_SEG_MAX_BYTES);
  if (capped === null)
    return json({ error: "Segment is too large." }, 413);
  const bytes = capped;
  if (bytes.length < 1000)
    return json({ error: "Segment was empty." }, 400);
  if (bytes.length > PHONE_SEG_MAX_BYTES)
    return json({ error: "Segment is too large." }, 413);
  cleanupPhoneSegments();
  mkdirSync2(PHONE_SEG_DIR, { recursive: true });
  const fileName = `${key}.${kind === "video" ? "v.mp4" : "a.m4a"}`;
  const tmpPath = join2(PHONE_SEG_DIR, `${fileName}.tmp-${Date.now()}`);
  writeFileSync2(tmpPath, bytes);
  renameSync(tmpPath, join2(PHONE_SEG_DIR, fileName));
  const metaPath = join2(PHONE_SEG_DIR, `${key}.json`);
  let meta = null;
  try {
    meta = JSON.parse(readFileSync2(metaPath, "utf8"));
  } catch {
    meta = null;
  }
  meta = {
    videoId,
    deviceId,
    startSec,
    endSec,
    segStartSec,
    segEndSec,
    audioSegStartSec: Number.isFinite(audioSegStartSec) ? audioSegStartSec : segStartSec,
    height: Number.isFinite(height) ? height : 0,
    muxed: q.get("muxed") === "1" || meta?.muxed === true,
    videoFile: kind === "video" ? fileName : meta?.videoFile ?? null,
    audioFile: kind === "audio" ? fileName : meta?.audioFile ?? null,
    createdAt: Date.now()
  };
  writeFileSync2(metaPath, JSON.stringify(meta));
  console.log(`[phone-segment] ${kind} ${videoId} ${startSec}-${endSec}s h=${meta.height} ${bytes.length}B complete=${!!(meta.videoFile && (meta.audioFile || meta.muxed))}`);
  return json({
    ok: true,
    complete: !!(meta.videoFile && (meta.audioFile || meta.muxed)),
    sizeBytes: bytes.length
  });
}
var PHONE_CAPTIONS_DIR = join2(CACHE_DIR, "phone-captions");
var PHONE_CAPTIONS_MAX_BYTES = 5 * 1024 * 1024;
var VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
var DEVICE_ID_RE = /^[A-Za-z0-9-]{8,80}$/;
function atomicWriteFile(path, data) {
  mkdirSync2(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    writeFileSync2(tmp, data);
    renameSync(tmp, path);
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {}
    throw e;
  }
}
async function readBodyCapped(req, cap) {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > cap)
    return null;
  if (!req.body)
    return Buffer.alloc(0);
  const chunks = [];
  let total = 0;
  const reader = req.body.getReader();
  for (;; ) {
    const { done, value } = await reader.read();
    if (done)
      break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel().catch(() => {
        return;
      });
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total);
}
function decodeXmlEntities(s) {
  return s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
function captionEventsToJson3(events) {
  return Buffer.from(JSON.stringify({ wireMagic: "pb3", events }), "utf8");
}
function parseTimedtextXml2(raw) {
  const events = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = pRe.exec(raw)) !== null) {
    const attrs = m[1];
    const t = Number(attrs.match(/\bt="(\d+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(t))
      continue;
    const d = Number(attrs.match(/\bd="(\d+)"/)?.[1] ?? 2000);
    const text = decodeXmlEntities(m[2].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (text)
      events.push({
        tStartMs: t,
        dDurationMs: Math.max(400, Number.isFinite(d) ? d : 2000),
        segs: [{ utf8: text }]
      });
  }
  if (events.length > 0)
    return events;
  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  while ((m = textRe.exec(raw)) !== null) {
    const attrs = m[1];
    const start = Number(attrs.match(/\bstart="([\d.]+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(start))
      continue;
    const dur = Number(attrs.match(/\bdur="([\d.]+)"/)?.[1] ?? 2);
    const text = decodeXmlEntities(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (text)
      events.push({
        tStartMs: Math.round(start * 1000),
        dDurationMs: Math.max(400, Math.round((Number.isFinite(dur) ? dur : 2) * 1000)),
        segs: [{ utf8: text }]
      });
  }
  return events;
}
function parseWebVtt(raw) {
  const events = [];
  const timeRe = /(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/;
  for (const block of raw.split(/\n\n+/)) {
    const m = block.match(timeRe);
    if (!m)
      continue;
    const start = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    const end = Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number(m[8]) / 1000;
    const text = decodeXmlEntities(block.split(`
`).filter((line) => !line.includes("-->") && !/^\d+$/.test(line.trim())).join(" ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (text && end > start)
      events.push({
        tStartMs: Math.round(start * 1000),
        dDurationMs: Math.max(400, Math.round((end - start) * 1000)),
        segs: [{ utf8: text }]
      });
  }
  return events;
}
function normalizeCaptionPayload(bytes) {
  const raw = bytes.toString("utf8").replace(/^\uFEFF/, "");
  const head = raw.trimStart();
  if (head.startsWith("{")) {
    try {
      const data = JSON.parse(raw);
      const cues = (data.events ?? []).filter((ev) => typeof ev.tStartMs === "number" && (ev.segs ?? []).some((s) => (s.utf8 ?? "").trim())).length;
      return cues > 0 ? { stored: bytes, format: "json3", cues } : null;
    } catch {
      return null;
    }
  }
  if (head.startsWith("<")) {
    const events = parseTimedtextXml2(raw);
    if (events.length === 0)
      return null;
    return {
      stored: captionEventsToJson3(events),
      format: /<transcript[\s>]/.test(raw) ? "srv1" : "srv3",
      cues: events.length
    };
  }
  if (head.startsWith("WEBVTT")) {
    const events = parseWebVtt(raw);
    if (events.length === 0)
      return null;
    return { stored: captionEventsToJson3(events), format: "vtt", cues: events.length };
  }
  return null;
}
function phoneCaptionsStatus(videoId, deviceId) {
  const bases = deviceId ? [`${videoId}.${deviceId}`] : [videoId];
  for (const base of bases)
    for (const ext of ["json", "json3"]) {
      const path = join2(PHONE_CAPTIONS_DIR, `${base}.${ext}`);
      try {
        const st = statSync2(path);
        if (!st.isFile() || st.size === 0)
          continue;
        let lang;
        try {
          const meta = JSON.parse(readFileSync2(join2(PHONE_CAPTIONS_DIR, `${base}.meta.json`), "utf8"));
          if (typeof meta.lang === "string" && meta.lang)
            lang = meta.lang;
        } catch {}
        return { have: true, ...lang ? { lang } : {}, bytes: st.size };
      } catch {}
    }
  return { have: false, bytes: 0 };
}
async function handlePhoneCaptions(req, url) {
  const q = url.searchParams;
  const videoId = q.get("videoId") ?? "";
  if (req.method === "GET") {
    const deviceId = q.get("deviceId");
    if (!VIDEO_ID_RE.test(videoId) || deviceId !== null && !DEVICE_ID_RE.test(deviceId))
      return json({ error: "Bad request." }, 400);
    return json({ ok: true, ...phoneCaptionsStatus(videoId, deviceId) });
  }
  if (req.method !== "POST")
    return json({ error: "Not found." }, 404);
  const deviceId = q.get("deviceId") ?? "";
  const langRaw = q.get("lang") ?? "";
  if (!VIDEO_ID_RE.test(videoId) || !DEVICE_ID_RE.test(deviceId) || langRaw !== "" && !/^[A-Za-z0-9._-]{1,35}$/.test(langRaw))
    return json({ error: "Bad captions request." }, 400);
  const lang = langRaw || null;
  const bytes = await readBodyCapped(req, PHONE_CAPTIONS_MAX_BYTES);
  if (bytes === null)
    return json({ error: "Captions are too large." }, 413);
  if (bytes.length === 0)
    return json({ error: "Captions were empty." }, 400);
  const normalized = normalizeCaptionPayload(bytes);
  if (!normalized)
    return json({ error: "Captions had no readable lines (expected json3/srv3/vtt)." }, 400);
  atomicWriteFile(join2(PHONE_CAPTIONS_DIR, `${videoId}.${deviceId}.json`), normalized.stored);
  const meta = {
    videoId,
    deviceId,
    lang,
    bytes: normalized.stored.length,
    format: normalized.format,
    cues: normalized.cues,
    updatedAt: Date.now()
  };
  atomicWriteFile(join2(PHONE_CAPTIONS_DIR, `${videoId}.${deviceId}.meta.json`), JSON.stringify(meta));
  console.log(`[phone-captions] ${videoId} lang=${lang ?? "?"} format=${normalized.format} cues=${normalized.cues} ${bytes.length}B stored`);
  return json({
    ok: true,
    have: true,
    ...lang ? { lang } : {},
    bytes: normalized.stored.length,
    format: normalized.format,
    cues: normalized.cues
  });
}
var PHONE_TTS_DIR = join2(CACHE_DIR, "phone-tts");
var PHONE_TTS_MAX_BYTES = 5 * 1024 * 1024;
var PHONE_TTS_HASH_RE = /^[a-f0-9]{64}$/;
var PHONE_TTS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
function sniffPhoneTtsExt(bytes) {
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE")
    return "wav";
  if (bytes.length >= 3 && bytes.toString("ascii", 0, 3) === "ID3")
    return "mp3";
  if (bytes.length >= 2 && bytes[0] === 255 && (bytes[1] & 224) === 224 && (bytes[1] & 6) !== 0)
    return "mp3";
  return null;
}
function phoneTtsStatus(deviceId, hash) {
  for (const ext of ["wav", "mp3"]) {
    try {
      const st = statSync2(join2(PHONE_TTS_DIR, deviceId, `${hash}.${ext}`));
      if (st.isFile() && st.size >= 512)
        return { have: true, ext, bytes: st.size };
    } catch {}
  }
  return { have: false, bytes: 0 };
}
async function handlePhoneTts(req, url) {
  const q = url.searchParams;
  const deviceId = q.get("deviceId") ?? "";
  const hash = q.get("hash") ?? "";
  if (req.method === "GET") {
    const hashesParam = q.get("hashes");
    if (hashesParam !== null) {
      const hashes = hashesParam.split(",").map((h) => h.trim()).filter(Boolean);
      if (!DEVICE_ID_RE.test(deviceId) || hashes.length === 0 || hashes.length > 40 || !hashes.every((h) => PHONE_TTS_HASH_RE.test(h)))
        return json({ error: "Bad request." }, 400);
      const have = hashes.map((h) => phoneTtsStatus(deviceId, h).have);
      const results = {};
      hashes.forEach((h, i) => {
        results[h] = have[i];
      });
      return json({ ok: true, have, results });
    }
    if (!DEVICE_ID_RE.test(deviceId) || !PHONE_TTS_HASH_RE.test(hash))
      return json({ error: "Bad request." }, 400);
    return json({ ok: true, ...phoneTtsStatus(deviceId, hash) });
  }
  if (req.method !== "POST")
    return json({ error: "Not found." }, 404);
  const lang = q.get("lang") ?? "";
  const gender = q.get("gender") ?? "";
  if (!DEVICE_ID_RE.test(deviceId) || !PHONE_TTS_HASH_RE.test(hash) || lang !== "hi" && lang !== "en" || gender !== "male" && gender !== "female")
    return json({ error: "Bad phone-tts request." }, 400);
  const bytes = await readBodyCapped(req, PHONE_TTS_MAX_BYTES);
  if (bytes === null)
    return json({ error: "Voice audio is too large." }, 413);
  if (bytes.length < 512)
    return json({ error: "Voice audio was empty." }, 400);
  const ext = sniffPhoneTtsExt(bytes);
  if (!ext)
    return json({ error: "Voice audio must be wav or mp3." }, 400);
  const dir = join2(PHONE_TTS_DIR, deviceId);
  atomicWriteFile(join2(dir, `${hash}.${ext}`), bytes);
  try {
    unlinkSync(join2(dir, `${hash}.${ext === "wav" ? "mp3" : "wav"}`));
  } catch {}
  atomicWriteFile(join2(dir, `${hash}.json`), JSON.stringify({
    deviceId,
    lang,
    gender,
    hash,
    ext,
    bytes: bytes.length,
    updatedAt: Date.now()
  }));
  try {
    const now = Date.now();
    for (const name of readdirSync2(dir)) {
      try {
        const p = join2(dir, name);
        if (now - statSync2(p).mtimeMs > PHONE_TTS_TTL_MS)
          unlinkSync(p);
      } catch {}
    }
  } catch {}
  console.log(`[phone-tts] ${lang}/${gender} ${hash.slice(0, 12)}\u2026 ${ext} ${bytes.length}B stored`);
  return json({ ok: true, have: true, ext, bytes: bytes.length });
}
var PHONE_DEBUG_FILE = join2(CACHE_DIR, "phone-debug.log");
var PHONE_DEBUG_MAX_ENTRIES = 500;
var phoneDebugSeq = 0;
function readPhoneDebugDisk() {
  try {
    const entries = [];
    for (const line of readFileSync2(PHONE_DEBUG_FILE, "utf8").split(`
`)) {
      if (!line.trim())
        continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed && typeof parsed === "object")
          entries.push(parsed);
      } catch {}
    }
    return entries.slice(-PHONE_DEBUG_MAX_ENTRIES);
  } catch {
    return [];
  }
}
var phoneDebugLog = readPhoneDebugDisk();
function persistPhoneDebugEntry(entry) {
  try {
    mkdirSync2(CACHE_DIR, { recursive: true });
    if (phoneDebugLog.length > PHONE_DEBUG_MAX_ENTRIES) {
      phoneDebugLog.splice(0, phoneDebugLog.length - PHONE_DEBUG_MAX_ENTRIES);
      atomicWriteFile(PHONE_DEBUG_FILE, phoneDebugLog.map((e) => JSON.stringify(e)).join(`
`) + `
`);
    } else {
      appendFileSync(PHONE_DEBUG_FILE, JSON.stringify(entry) + `
`);
    }
  } catch (e) {
    console.error("[phone-debug] persist failed:", e.message);
  }
}
async function handlePhoneDebug(req, url) {
  if (req.method === "GET") {
    const limitRaw = Number(url.searchParams.get("limit") ?? 200);
    const limit = Number.isFinite(limitRaw) ? Math.min(PHONE_DEBUG_MAX_ENTRIES, Math.max(1, Math.floor(limitRaw))) : 200;
    const seen = new Set;
    const merged = [];
    for (const entry of [...readPhoneDebugDisk(), ...phoneDebugLog]) {
      const key = typeof entry.id === "string" ? entry.id : JSON.stringify(entry);
      if (seen.has(key))
        continue;
      seen.add(key);
      merged.push(entry);
    }
    return json({ ok: true, entries: merged.slice(-limit) });
  }
  if (req.method !== "POST")
    return json({ error: "Not found." }, 404);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body))
    return json({ error: "Bad request." }, 400);
  let entry = {
    ...body,
    at: new Date().toISOString(),
    id: `${Date.now().toString(36)}-${(phoneDebugSeq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  };
  const serialized = JSON.stringify(entry);
  if (serialized.length > 8192)
    entry = {
      at: entry.at,
      id: entry.id,
      source: body.source,
      event: body.event,
      truncated: true,
      preview: serialized.slice(0, 2000)
    };
  phoneDebugLog.push(entry);
  persistPhoneDebugEntry(entry);
  console.log("[phone-debug]", JSON.stringify(entry).slice(0, 600));
  return json({ ok: true });
}
var OTP_TTL_MS = 10 * 60 * 1000;
var SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
function sha256(s) {
  return createHash2("sha256").update(s).digest("hex");
}
function otpSecret() {
  return process.env.OTP_SECRET || process.env.ADMIN_TOKEN || "clipkaro-dev-secret";
}
function normEmail(v) {
  const e = v.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
}
function normPhone(v) {
  let p = v.replace(/[\s()-]/g, "");
  if (/^[6-9]\d{9}$/.test(p))
    p = "+91" + p;
  return /^\+[1-9]\d{7,14}$/.test(p) ? p : null;
}
function emailProvidersConfigured() {
  const list = [];
  if (process.env.BREVO_API_KEY)
    list.push("brevo");
  if (process.env.RESEND_API_KEY)
    list.push("resend");
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
    list.push("smtp");
  return list;
}
function otpFromAddress(fallback) {
  const raw = (process.env.OTP_FROM_EMAIL || "").trim();
  if (!raw)
    return fallback;
  const m = raw.match(/<([^<>]+)>/);
  return (m ? m[1] : raw).trim() || fallback;
}
async function sendEmailOtp(email, code) {
  const text = `Your clipkaro login code is ${code}. It expires in 10 minutes.`;
  const subject = "Your clipkaro login code";
  const attempts = [];
  if (process.env.BREVO_API_KEY)
    attempts.push({ name: "brevo", run: async () => {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", signal: AbortSignal.timeout(1e4), headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json" }, body: JSON.stringify({ sender: { email: otpFromAddress("no-reply@clipkaro.app"), name: "clipkaro" }, to: [{ email }], subject, textContent: text }) });
      if (!r.ok) {
        const e = new Error(`brevo ${r.status}`);
        e.status = r.status;
        throw e;
      }
    } });
  if (process.env.RESEND_API_KEY)
    attempts.push({ name: "resend", run: async () => {
      const from = process.env.OTP_FROM_EMAIL ? `clipkaro <${otpFromAddress("onboarding@resend.dev")}>` : "clipkaro <onboarding@resend.dev>";
      const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(1e4), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ from, to: [email], subject, text }) });
      if (!r.ok) {
        const e = new Error(`resend ${r.status}`);
        e.status = r.status;
        throw e;
      }
    } });
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
    attempts.push({ name: "smtp", run: () => smtpSend(email, text) });
  if (!attempts.length)
    console.error("[otp-email] no email provider configured (set BREVO_API_KEY, RESEND_API_KEY, or SMTP_HOST/SMTP_USER/SMTP_PASS)");
  for (const a of attempts) {
    try {
      await a.run();
      return a.name;
    } catch (e) {
      const err = e;
      console.error(`[otp-email] provider=${a.name} failed${err.status ? ` status=${err.status}` : ` error=${String(err.message || err).slice(0, 120)}`}`);
    }
  }
  throw new Error("Could not send the code right now. Please try again in a minute.");
}
async function smtpSend(to, text) {
  const host = process.env.SMTP_HOST, port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  const from = process.env.OTP_FROM_EMAIL || user;
  let buf = "";
  let waiter = null;
  const sock = await Bun.connect({ hostname: host, port, tls: port === 465, socket: {
    data(_s, d) {
      buf += new TextDecoder().decode(d);
      if (waiter && /\r\n$/.test(buf)) {
        const w = waiter;
        waiter = null;
        const out = buf;
        buf = "";
        w(out);
      }
    },
    error() {
      if (waiter) {
        const w = waiter;
        waiter = null;
        w("");
      }
    }
  } });
  const read = () => new Promise((res) => {
    if (buf) {
      const o = buf;
      buf = "";
      res(o);
    } else
      waiter = res;
    setTimeout(() => {
      if (waiter) {
        waiter = null;
        res(buf);
        buf = "";
      }
    }, 1e4);
  });
  const cmd = async (line, expect) => {
    sock.write(line + `\r
`);
    const r = await read();
    if (!r.startsWith(expect))
      throw new Error(`SMTP failed: ${r.slice(0, 120)}`);
    return r;
  };
  try {
    await read();
    await cmd(`EHLO clipkaro`, "250");
    if (port !== 465) {
      await cmd("STARTTLS", "220");
      if (sock.upgradeTLS)
        sock.upgradeTLS({ hostname: host });
      await cmd(`EHLO clipkaro`, "250");
    }
    await cmd("AUTH LOGIN", "334");
    await cmd(Buffer.from(user).toString("base64"), "334");
    await cmd(Buffer.from(pass).toString("base64"), "235");
    await cmd(`MAIL FROM:<${from.replace(/.*<|>.*/g, "")}>`, "250");
    await cmd(`RCPT TO:<${to}>`, "250");
    await cmd("DATA", "354");
    sock.write(`From: clipkaro <${from.replace(/.*<|>.*/g, "")}>\r
To: ${to}\r
Subject: Your clipkaro login code\r
\r
${text}\r
.\r
`);
    const r = await read();
    if (!r.startsWith("250"))
      throw new Error(`SMTP send failed: ${r.slice(0, 120)}`);
    await cmd("QUIT", "221").catch(() => {
      return;
    });
  } finally {
    try {
      sock.end();
    } catch {}
  }
}
async function sendSmsOtp(phone, code) {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const r = await fetch("https://control.msg91.com/api/v5/otp", { method: "POST", headers: { authkey: process.env.MSG91_AUTH_KEY, "content-type": "application/json" }, body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, mobile: phone.replace("+", ""), otp: code }) });
    if (!r.ok)
      throw new Error(`SMS provider failed (${r.status})`);
    return "msg91";
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: "POST", headers: { authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"), "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM, Body: `Your clipkaro login code is ${code}. It expires in 10 minutes.` }) });
    if (!r.ok)
      throw new Error(`SMS provider failed (${r.status})`);
    return "twilio";
  }
  throw new Error("Phone SMS login is not available yet. Please use Email to create your account.");
}
function sessionUser(req) {
  const h = req.headers.get("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "").trim();
  if (!token)
    return null;
  const row = sqlite.query("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").get(sha256(token), Date.now());
  if (row)
    sqlite.query("UPDATE sessions SET last_seen_at=? WHERE token_hash=?").run(Date.now(), sha256(token));
  return row ?? null;
}
function userStats(user) {
  const q = (sql) => sqlite.query(sql).get(user.account_device_id)?.n ?? 0;
  const jobs2 = q("SELECT COUNT(*) n FROM jobs WHERE device_id=?");
  const clipsTotal = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=?");
  const clipsReady = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=? AND c.status='ready'");
  const making = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=? AND c.status IN ('queued','processing')");
  const phoneClips = sqlite.query("SELECT COUNT(*) n FROM clip_history WHERE user_id=?").get(user.id)?.n ?? 0;
  const history = sqlite.query("SELECT file_name,title,size_bytes,duration_sec,created_at FROM clip_history WHERE user_id=? ORDER BY created_at DESC LIMIT 100").all(user.id);
  const recentJobs = sqlite.query("SELECT id,source_title,platform,mode,status,created_at FROM jobs WHERE device_id=? ORDER BY id DESC LIMIT 20").all(user.account_device_id);
  return { jobs: jobs2, clipsTotal, clipsReady, making, phoneClips, history, recentJobs };
}
function publicUser(u) {
  return { id: u.id, email: u.email, phone: u.phone, accountDeviceId: u.account_device_id, createdAt: u.created_at, lastLoginAt: u.last_login_at };
}
function ensureFeatureTable() {
  sqlite.exec("CREATE TABLE IF NOT EXISTS feature_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, identifier TEXT, title TEXT NOT NULL, detail TEXT, device_id TEXT, ip TEXT, created_at INTEGER NOT NULL)");
  const cols = sqlite.query("PRAGMA table_info(feature_requests)").all();
  const userCol = cols.find((c) => c.name === "user_id");
  if (userCol && userCol.notnull === 1) {
    sqlite.exec(`CREATE TABLE feature_requests_v53 (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, identifier TEXT, title TEXT NOT NULL, detail TEXT, device_id TEXT, ip TEXT, created_at INTEGER NOT NULL);
      INSERT INTO feature_requests_v53(id,user_id,identifier,title,detail,created_at) SELECT id,user_id,identifier,title,detail,created_at FROM feature_requests;
      DROP TABLE feature_requests;
      ALTER TABLE feature_requests_v53 RENAME TO feature_requests;`);
  } else {
    if (!cols.some((c) => c.name === "device_id"))
      sqlite.exec("ALTER TABLE feature_requests ADD COLUMN device_id TEXT");
    if (!cols.some((c) => c.name === "ip"))
      sqlite.exec("ALTER TABLE feature_requests ADD COLUMN ip TEXT");
  }
}
function httpsUrlOrNull(v) {
  const s = (v || "").trim();
  return /^https:\/\/[^\s]+$/i.test(s) ? s : null;
}
async function handleAuth(req, url) {
  const path = url.pathname;
  if (path === "/app-config" && req.method === "GET") {
    return json({
      supportQrUrl: httpsUrlOrNull(process.env.SUPPORT_QR_URL),
      instagramUrl: httpsUrlOrNull(process.env.INSTAGRAM_URL),
      supportNote: (process.env.SUPPORT_NOTE || "").trim().slice(0, 300) || null
    });
  }
  if (path === "/update-check" && req.method === "GET") {
    const current = Number(url.searchParams.get("versionCode") || 0);
    const latest = Number(process.env.LATEST_VERSION_CODE || 23);
    return json({ updateAvailable: latest > current, latestVersionCode: latest, latestVersionName: process.env.LATEST_VERSION_NAME || "5.3", apkUrl: process.env.LATEST_APK_URL || "https://github.com/aditya-ugc/clipkaro-final/releases/tag/v1.0", notes: process.env.LATEST_UPDATE_NOTES || "Simple app: no login, straight to making clips. Support us and Menu inside." });
  }
  if (path === "/admin" && req.method === "GET")
    return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (path.startsWith("/admin/")) {
    const token = (req.headers.get("x-admin-token") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "")).trim();
    if (!process.env.ADMIN_TOKEN)
      return json({ error: "ADMIN_TOKEN is not set on the server yet." }, 503);
    if (token !== process.env.ADMIN_TOKEN)
      return json({ error: "Wrong admin token." }, 401);
    if (path === "/admin/users") {
      const users = sqlite.query(`SELECT u.id,u.email,u.phone,u.created_at,u.last_login_at,
        (SELECT COUNT(*) FROM jobs j WHERE j.device_id=u.account_device_id) jobs,
        (SELECT COUNT(*) FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=u.account_device_id AND c.status='ready') clips_ready,
        (SELECT COUNT(*) FROM clip_history h WHERE h.user_id=u.id) phone_clips,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?) active_sessions
        FROM users u ORDER BY u.id DESC LIMIT 500`).all(Date.now());
      const totals = sqlite.query("SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM jobs) jobs,(SELECT COUNT(*) FROM clips WHERE status='ready') clips_ready").get();
      return json({ users, totals });
    }
    if (path === "/admin/logins")
      return json({ logins: sqlite.query("SELECT identifier,channel,created_at FROM login_events ORDER BY id DESC LIMIT 100").all() });
    if (path === "/admin/feature-requests") {
      ensureFeatureTable();
      return json({ featureRequests: sqlite.query("SELECT f.id,f.title,f.detail,f.created_at,f.device_id,COALESCE(u.email,u.phone,f.identifier) identifier FROM feature_requests f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 200").all() });
    }
    return json({ error: "Not found." }, 404);
  }
  if (path === "/auth/request-otp" && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const channel = body.channel === "phone" ? "phone" : "email";
    const identifier = channel === "email" ? normEmail(String(body.identifier || "")) : normPhone(String(body.identifier || ""));
    if (!identifier)
      return json({ error: channel === "email" ? "Enter a valid email address." : "Enter a valid phone number with country code." }, 400);
    const now = Date.now();
    const recent = sqlite.query("SELECT COUNT(*) n, MAX(created_at) last FROM otp_codes WHERE identifier=? AND created_at>?").get(identifier, now - 15 * 60 * 1000);
    if ((recent?.n ?? 0) >= 3)
      return json({ error: "Too many codes requested. Wait 15 minutes and try again." }, 429);
    if (recent?.last && now - recent.last < 30000)
      return json({ error: "Wait 30 seconds before requesting another code." }, 429);
    const code = String(Math.floor(1e5 + Math.random() * 900000));
    let provider = "dev";
    if (process.env.AUTH_DEV_OTP === "1")
      provider = "dev";
    else {
      try {
        provider = channel === "email" ? await sendEmailOtp(identifier, code) : await sendSmsOtp(identifier, code);
      } catch (e) {
        return json({ error: e.message }, 503);
      }
    }
    sqlite.query("INSERT INTO otp_codes(identifier,channel,code_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,0,?)").run(identifier, channel, sha256(identifier + ":" + code + ":" + otpSecret()), now + OTP_TTL_MS, now);
    return json({ ok: true, channel, identifier, provider, ...provider === "dev" ? { devOtp: code, warning: "Dev OTP mode is ON (AUTH_DEV_OTP=1). Turn it off before public launch." } : {} });
  }
  if (path === "/auth/verify" && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const channel = body.channel === "phone" ? "phone" : "email";
    const identifier = channel === "email" ? normEmail(String(body.identifier || "")) : normPhone(String(body.identifier || ""));
    const code = String(body.code || "").trim();
    if (!identifier || !/^\d{6}$/.test(code))
      return json({ error: "Enter the 6-digit code." }, 400);
    const row = sqlite.query("SELECT * FROM otp_codes WHERE identifier=? ORDER BY id DESC LIMIT 1").get(identifier);
    if (!row || row.expires_at < Date.now())
      return json({ error: "Code expired. Request a new one." }, 400);
    if (row.attempts >= 5)
      return json({ error: "Too many wrong attempts. Request a new code." }, 429);
    if (row.code_hash !== sha256(identifier + ":" + code + ":" + otpSecret())) {
      sqlite.query("UPDATE otp_codes SET attempts=attempts+1 WHERE id=?").run(row.id);
      return json({ error: "Wrong code. Check and try again." }, 400);
    }
    sqlite.query("DELETE FROM otp_codes WHERE identifier=?").run(identifier);
    const now = Date.now();
    let user = sqlite.query(channel === "email" ? "SELECT * FROM users WHERE email=?" : "SELECT * FROM users WHERE phone=?").get(identifier);
    let isNew = false;
    if (!user) {
      const acct = "acct-" + crypto.randomUUID();
      sqlite.query(channel === "email" ? "INSERT INTO users(email,account_device_id,created_at,last_login_at) VALUES(?,?,?,?)" : "INSERT INTO users(phone,account_device_id,created_at,last_login_at) VALUES(?,?,?,?)").run(identifier, acct, now, now);
      user = sqlite.query("SELECT * FROM users WHERE account_device_id=?").get(acct);
      isNew = true;
    } else
      sqlite.query("UPDATE users SET last_login_at=? WHERE id=?").run(now, user.id);
    const guest = typeof body.guestDeviceId === "string" && /^[A-Za-z0-9-]{8,80}$/.test(body.guestDeviceId) ? body.guestDeviceId : null;
    let migratedJobs = 0;
    if (guest && guest !== user.account_device_id) {
      const claimed = sqlite.query("SELECT user_id FROM claimed_devices WHERE device_id=?").get(guest);
      if (!claimed || claimed.user_id === user.id) {
        migratedJobs = sqlite.query("SELECT COUNT(*) n FROM jobs WHERE device_id=?").get(guest)?.n ?? 0;
        sqlite.query("UPDATE jobs SET device_id=? WHERE device_id=?").run(user.account_device_id, guest);
        sqlite.query("UPDATE templates SET device_id=? WHERE device_id=?").run(user.account_device_id, guest);
        sqlite.query("INSERT OR REPLACE INTO claimed_devices(device_id,user_id,created_at) VALUES(?,?,?)").run(guest, user.id, now);
      }
    }
    const token = crypto.randomUUID() + "." + crypto.randomUUID();
    sqlite.query("INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)").run(sha256(token), user.id, now, now + SESSION_TTL_MS, now);
    sqlite.query("INSERT INTO login_events(user_id,identifier,channel,created_at) VALUES(?,?,?,?)").run(user.id, identifier, channel, now);
    return json({ ok: true, token, isNew, migratedJobs, user: publicUser(user), stats: userStats(user) });
  }
  const user = sessionUser(req);
  if (path === "/auth/me" && req.method === "GET") {
    if (!user)
      return json({ user: null });
    return json({ user: publicUser(user), stats: userStats(user) });
  }
  if (path === "/auth/logout" && req.method === "POST") {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (token)
      sqlite.query("DELETE FROM sessions WHERE token_hash=?").run(sha256(token));
    return json({ ok: true });
  }
  if (path === "/auth/sync-clips" && req.method === "POST") {
    if (!user)
      return json({ error: "Login required." }, 401);
    const body = await req.json().catch(() => ({}));
    const clips2 = Array.isArray(body.clips) ? body.clips.slice(0, 200) : [];
    let saved = 0;
    for (const c of clips2) {
      const name = String(c.fileName || c.name || "").slice(0, 200);
      if (!name)
        continue;
      sqlite.query("INSERT INTO clip_history(user_id,file_name,title,size_bytes,duration_sec,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,file_name) DO UPDATE SET title=excluded.title,size_bytes=excluded.size_bytes,duration_sec=excluded.duration_sec").run(user.id, name, c.title ? String(c.title).slice(0, 200) : null, Number(c.sizeBytes) || null, Number(c.durationSec) || null, Number(c.createdAt) || Date.now());
      saved++;
    }
    return json({ ok: true, saved, stats: userStats(user) });
  }
  if ((path === "/feature-request" || path === "/auth/feature-request") && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const title = String(body.title || "").trim().slice(0, 120);
    const detail = String(body.detail || "").trim().slice(0, 2000);
    if (title.length < 3)
      return json({ error: "Write a short title for your request." }, 400);
    const emailRaw = String(body.email || "").trim();
    const email = emailRaw ? normEmail(emailRaw) : null;
    if (emailRaw && !email)
      return json({ error: "That email does not look right. Fix it or leave it empty." }, 400);
    const deviceId = typeof body.deviceId === "string" && /^[A-Za-z0-9-]{8,80}$/.test(body.deviceId) ? body.deviceId : null;
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 64) || null;
    ensureFeatureTable();
    const now = Date.now();
    const recent = sqlite.query("SELECT COUNT(*) n, MAX(created_at) last FROM feature_requests WHERE created_at>? AND ((? IS NOT NULL AND device_id=?) OR (? IS NOT NULL AND ip=?))").get(now - 24 * 60 * 60 * 1000, deviceId, deviceId, ip, ip);
    if ((recent?.n ?? 0) >= 5)
      return json({ error: "You have sent 5 requests today. Please try again tomorrow." }, 429);
    if (recent?.last && now - recent.last < 60000)
      return json({ error: "Wait a minute before sending another request." }, 429);
    sqlite.query("INSERT INTO feature_requests(user_id,identifier,title,detail,device_id,ip,created_at) VALUES(?,?,?,?,?,?,?)").run(user?.id ?? null, email || user?.email || user?.phone || null, title, detail || null, deviceId, ip, now);
    return json({ ok: true });
  }
  return json({ error: "Not found." }, 404);
}
var ADMIN_HTML = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>clipkaro admin</title>
<body style="font-family:system-ui;background:#060e11;color:#e6fffa;margin:0;padding:20px">
<h1>clipkaro admin</h1><p>Owner only. Paste your ADMIN_TOKEN.</p>
<input id="t" type="password" placeholder="Admin token" style="padding:12px;border-radius:10px;width:min(420px,90%)">
<button onclick="load()" style="padding:12px 18px;border-radius:10px;background:#2dd4bf;border:0;font-weight:700">Open</button>
<pre id="out" style="white-space:pre-wrap"></pre>
<script>
async function load(){const t=document.getElementById('t').value;localStorage.setItem('ck-admin',t);
const h={'x-admin-token':t};const u=await(await fetch('/admin/users',{headers:h})).json();
const l=await(await fetch('/admin/logins',{headers:h})).json();
const f=await(await fetch('/admin/feature-requests',{headers:h})).json();
document.getElementById('out').textContent=JSON.stringify({totals:u.totals,users:u.users,recentLogins:l.logins,featureRequests:f.featureRequests},null,2);}
document.getElementById('t').value=localStorage.getItem('ck-admin')||'';
</script></body>`;
function isCorsPath(pathname) {
  return pathname === "/actions" || pathname === "/health" || pathname.startsWith("/phone-") || pathname.startsWith("/blobs/") || pathname.startsWith("/auth/") || pathname.startsWith("/admin") || pathname === "/update-check" || pathname === "/app-config" || pathname === "/feature-request";
}
var CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
  "access-control-allow-headers": "content-type, range, if-range, if-none-match, authorization, x-admin-token",
  "access-control-expose-headers": "content-range, content-length, accept-ranges, etag, content-disposition",
  "access-control-max-age": "86400"
};
function withCors(req, res) {
  const { pathname } = new URL(req.url);
  if (!isCorsPath(pathname))
    return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS))
    headers.set(k, v);
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers
  });
}
async function handleRequest(req) {
  const url = new URL(req.url);
  const { pathname } = url;
  if (req.method === "OPTIONS" && isCorsPath(pathname))
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    if (pathname === "/health")
      return json({
        ok: true,
        service: "clipkaro",
        version: "phone-segment-v18",
        auth: false,
        loginRequired: false,
        adminPanel: true,
        updateCheck: true,
        appConfig: true,
        featureRequests: true,
        supportQrConfigured: !!httpsUrlOrNull(process.env.SUPPORT_QR_URL),
        instagramConfigured: !!httpsUrlOrNull(process.env.INSTAGRAM_URL),
        otpEmailConfigured: emailProvidersConfigured().length > 0,
        emailProviders: emailProvidersConfigured(),
        otpSmsConfigured: !!(process.env.MSG91_AUTH_KEY || process.env.TWILIO_ACCOUNT_SID),
        devOtp: process.env.AUTH_DEV_OTP === "1",
        persistence: process.env.DATABASE_URL ? "external-db-configured" : "sqlite-ephemeral-host",
        phoneLibrary: true,
        phoneCaptions: true,
        phoneTts: true,
        phoneDebugPersist: true,
        cors: true,
        bundledUi: true,
        clipRetention: "no-ttl",
        clipAutoSaveToPhone: "v2-mediastore-retry",
        actions: Object.keys(actionMap).length,
        migrationsApplied,
        uptimeSec: Math.round(process.uptime())
      });
    if (pathname === "/actions" && req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body?.action)
        return json({ error: "Missing action." }, 400);
      const started = Date.now();
      try {
        const result = await dispatch(body.action, body.args ?? {}, requestOrigin(req));
        maybeKickJobDriver(body.action, body.args ?? {}, result);
        const ms = Date.now() - started;
        console.log(`[action] ${body.action} ${ms}ms ok`);
        return json(result ?? null);
      } catch (e) {
        const err = e;
        const isZod = Array.isArray(err.issues);
        console.error(`[action] ${body.action} failed:`, err.message);
        return json({
          error: isZod ? `Invalid request: ${err.message.slice(0, 300)}` : err.message || "Something went wrong. Please try again."
        }, err.status ?? (isZod ? 400 : 500));
      }
    }
    if (pathname.startsWith("/auth/") || pathname.startsWith("/admin") || pathname === "/update-check" || pathname === "/app-config" || pathname === "/feature-request")
      return handleAuth(req, url);
    if (pathname === "/phone-segment")
      return handlePhoneSegment(req, url);
    if (pathname === "/phone-captions")
      return handlePhoneCaptions(req, url);
    if (pathname === "/phone-tts")
      return handlePhoneTts(req, url);
    if (pathname === "/phone-debug")
      return handlePhoneDebug(req, url);
    if (pathname.startsWith("/blobs/") || pathname.startsWith("/auth/") || pathname.startsWith("/admin") || pathname === "/update-check" && (req.method === "GET" || req.method === "HEAD")) {
      const key = pathname.slice("/blobs/".length).split("/").map(decodeURIComponent).join("/");
      return serveBlob(req, key);
    }
    if (req.method === "GET" || req.method === "HEAD")
      return serveStatic(pathname);
    return json({ error: "Not found." }, 404);
  } catch (e) {
    console.error("[http]", e);
    return json({ error: "Server error. Please try again." }, 500);
  }
}
var server = Bun.serve({
  port: PORT,
  hostname: HOST,
  idleTimeout: 255,
  maxRequestBodySize: 128 * 1024 * 1024,
  fetch: (req) => handleRequest(req).then((res) => withCors(req, res))
});
async function resumeStuckJobs() {
  try {
    const stuck = sqlite.query("SELECT id, device_id FROM jobs WHERE status IN ('queued','processing') AND device_id IS NOT NULL ORDER BY id").all();
    if (stuck.length === 0)
      return;
    console.log(`[resume] ${stuck.length} stuck job(s) after boot: ${stuck.map((j) => j.id).join(",")}`);
    for (const job of stuck)
      kickJobDriver(job.id, job.device_id);
  } catch (e) {
    console.error("[resume] failed:", e.message);
  }
}
setTimeout(() => void resumeStuckJobs(), 250);
console.log(`clipkaro hosted server on http://${HOST}:${server.port} ` + `(data=${DATA_DIR}, client=${CLIENT_DIST}, actions=${Object.keys(actionMap).length}` + `${migrationsApplied.length ? `, migrations=${migrationsApplied.join(",")}` : ""})`);
