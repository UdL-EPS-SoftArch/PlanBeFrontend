Feature: Comentarios de una quedada
  In order to talk with the other people of a meetup
  As a user who can see the meetup
  I want to read, write and delete comments

  Scenario: Una quedada sin comentarios muestra el estado vacío
    Given a public meetup created by a test user
    When I open the meetup detail page as the owner
    Then I should see that there are no comments yet

  Scenario: Un visitante comenta y el comentario aparece sin recargar
    Given a public meetup created by a test user
    And a second test user
    When I open the meetup detail page as the visitor
    And I write the comment "¿Hay que traer algo?"
    Then I should see the comment "¿Hay que traer algo?" by the visitor
    When I reload the page
    Then I should see the comment "¿Hay que traer algo?" by the visitor

  Scenario: No se puede publicar un comentario vacío
    Given a public meetup created by a test user
    When I open the meetup detail page as the owner
    And I write the comment ""
    Then I should see the comment error "El comentario no puede estar vacío."

  Scenario: El autor borra su comentario y el borrado persiste
    Given a public meetup created by a test user
    And the owner commented "Comentario para borrar"
    When I open the meetup detail page as the owner
    And I delete the comment "Comentario para borrar"
    Then I should not see the comment "Comentario para borrar"
    When I reload the page
    Then I should not see the comment "Comentario para borrar"

  Scenario: Un tercero no puede borrar comentarios ajenos
    Given a public meetup created by a test user
    And the owner commented "Comentario del organizador"
    And a second test user
    When I open the meetup detail page as the visitor
    Then I should see the comment "Comentario del organizador" by the owner
    And I should not be able to delete the comment "Comentario del organizador"

  Scenario: Una quedada cancelada no admite comentarios nuevos
    Given a public meetup created by a test user
    And the owner commented "Comentario antes de cancelar"
    When I open the meetup detail page as the owner
    And I cancel the meetup
    Then I should see the comment "Comentario antes de cancelar" by the owner
    And I should see that the meetup no longer accepts comments

  Scenario: Un usuario sin acceso no ve los comentarios
    Given a private meetup created by a test user
    And the owner commented "Comentario privado"
    And a second test user
    When I open the meetup detail page as the visitor
    Then I should see the friendly access denied page
    And I should not see the comment "Comentario privado"
