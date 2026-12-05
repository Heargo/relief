//! Seam 1 of ticket H01: framework modules of the TS adapter. A NestJS controller marks its
//! methods as routes (`VERB /prefix/path`); a framework applies only to files importing its
//! package; Express keeps working.

use relief_lang_ts::{FileIndex, TsAdapter};

fn index(source: &str) -> FileIndex {
    TsAdapter::new().index_file("src/queries.controller.ts", source.as_bytes())
}

fn routes(index: &FileIndex) -> Vec<(String, String)> {
    index
        .symbols
        .iter()
        .filter_map(|s| s.route.clone().map(|r| (s.name.clone(), r)))
        .collect()
}

fn r(name: &str, route: &str) -> (String, String) {
    (name.to_owned(), route.to_owned())
}

const NEST_IMPORT: &str =
    "import { Controller, Get, Post, Put, Patch, Delete } from \"@nestjs/common\";\n";

#[test]
fn a_nest_method_carries_the_route_of_its_controller_and_verb() {
    let src = format!(
        "{NEST_IMPORT}@Controller('queries')\nexport class QueriesController {{\n  @Post(':id/result')\n  getQueryResult() {{}}\n}}\n"
    );
    assert_eq!(
        routes(&index(&src)),
        vec![r(
            "QueriesController.getQueryResult",
            "POST /queries/:id/result"
        )]
    );
}

#[test]
fn the_route_method_has_the_route_subkind() {
    let src = format!(
        "{NEST_IMPORT}@Controller('queries')\nexport class C {{\n  @Get()\n  list() {{}}\n}}\n"
    );
    let idx = index(&src);
    let m = idx.symbols.iter().find(|s| s.name == "C.list").unwrap();
    assert_eq!(m.subkind, "route");
}

#[test]
fn a_verb_without_path_is_the_prefix_alone() {
    let src = format!(
        "{NEST_IMPORT}@Controller('queries')\nexport class C {{\n  @Get()\n  list() {{}}\n}}\n"
    );
    assert_eq!(routes(&index(&src)), vec![r("C.list", "GET /queries")]);
}

#[test]
fn a_controller_without_prefix_and_a_method_without_path_is_the_root() {
    let src =
        format!("{NEST_IMPORT}@Controller()\nexport class C {{\n  @Get()\n  root() {{}}\n}}\n");
    assert_eq!(routes(&index(&src)), vec![r("C.root", "GET /")]);
}

#[test]
fn a_controller_with_an_object_path_gives_the_prefix() {
    let src = format!(
        "{NEST_IMPORT}@Controller({{ path: 'queries' }})\nexport class C {{\n  @Delete(':id')\n  remove() {{}}\n}}\n"
    );
    assert_eq!(
        routes(&index(&src)),
        vec![r("C.remove", "DELETE /queries/:id")]
    );
}

#[test]
fn slashes_are_normalised() {
    let src = format!(
        "{NEST_IMPORT}@Controller('/queries/')\nexport class C {{\n  @Put('/:id/')\n  update() {{}}\n\n  @Patch('x')\n  patch() {{}}\n}}\n"
    );
    assert_eq!(
        routes(&index(&src)),
        vec![
            r("C.update", "PUT /queries/:id"),
            r("C.patch", "PATCH /queries/x")
        ]
    );
}

#[test]
fn the_same_code_without_the_nest_import_has_no_route() {
    let src = "@Controller('queries')\nexport class C {\n  @Post(':id/result')\n  getQueryResult() {}\n}\n";
    assert_eq!(routes(&index(src)), vec![]);
}

#[test]
fn express_routes_are_unchanged() {
    let src = "function ordersHandler() {}\nexport function register(app: any) {\n  app.get(\"/orders\", ordersHandler);\n}\n";
    assert_eq!(routes(&index(src)), vec![r("ordersHandler", "GET /orders")]);
}
